import type { CompileContext, Extension, Transform } from 'mdast-util-from-markdown';
import type { Extension as MicromarkExtension } from 'micromark-extension-gfm';
import { findItemLinks } from './item-link-text.js';

const itemLinkText = 'itemLinkText';
const itemLinkPrefix = 'agent-hub://';
type Construct = Extract<NonNullable<MicromarkExtension['text']>[number], { tokenize: unknown }>;
type Tokenizer = Construct['tokenize'];
type TokenizerContext = ThisParameterType<Tokenizer>;
type State = Parameters<Tokenizer>[1];
type Code = Parameters<State>[0];
type Event = TokenizerContext['events'][number];
type Token = Event[1];
const itemLinkToken = itemLinkText as Token['type'];
type MarkdownNode = {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  position?: Parameters<Transform>[0]['position'];
};

const itemLinkFromMarkdown: Extension = {
  enter: {
    [itemLinkText](token) {
      // This temporary node passes through GFM's parse-time text transforms unchanged.
      const node = { type: itemLinkText, value: this.sliceSerialize(token) };
      this.enter(node as unknown as Parameters<CompileContext['enter']>[0], token);
    },
  },
  exit: { [itemLinkText](token) { this.exit(token); } },
};

function restoreItemLinkText(node: MarkdownNode): void {
  if (!node.children) return;
  const children: MarkdownNode[] = [];
  let previousWasItemLink = false;
  for (const child of node.children) {
    const wasItemLink = child.type === itemLinkText;
    if (wasItemLink) child.type = 'text';
    const previous = children[children.length - 1];
    // Restore adjacent text so both renderers still check the full URI boundary.
    if ((wasItemLink || previousWasItemLink) && child.type === 'text' && previous?.type === 'text') {
      previous.value = (previous.value ?? '') + (child.value ?? '');
      if (previous.position && child.position) previous.position.end = child.position.end;
    } else {
      restoreItemLinkText(child);
      children.push(child);
    }
    previousWasItemLink = wasItemLink;
  }
  node.children = children;
}

function delimiterConstruct(context: TokenizerContext, marker: string): Construct | undefined {
  const constructs = context.parser.constructs.text[marker.charCodeAt(0)];
  const name = marker === '_' ? 'attention' : 'strikethrough';
  return (Array.isArray(constructs) ? constructs : [constructs]).find(construct => construct?.name === name);
}

function precedingDelimiters(context: TokenizerContext): Token[] {
  return context.events.flatMap(([event, token]) => event === 'exit' && (
    token.type === 'attentionSequence' || String(token.type) === 'strikethroughSequenceTemporary'
  ) ? [token] : []);
}

function closesSpan(context: TokenizerContext, preceding: Token[], closer: Token): boolean {
  const offset = closer.start.offset;
  // Native resolvers mutate delimiter events. Probe copies and let micromark
  // resolve the real events after the guard releases a confirmed closer.
  let events = [...preceding, closer].flatMap((token): Event[] => {
    const copy = { ...token };
    return [['enter', copy, context], ['exit', copy, context]];
  });
  // Micromark registers resolvers in tokenization order. An already closed
  // span can contain a delimiter that cannot close after that span has ended.
  const markers = preceding[0]?.type === 'attentionSequence' ? ['_', '~'] : ['~', '_'];
  for (const marker of markers) {
    const resolve = delimiterConstruct(context, marker)?.resolveAll;
    if (resolve) events = resolve(events, context);
  }
  return events.some(([event, token]) => event === 'enter' && token.start.offset === offset && (
    token.type === 'emphasisSequence' || token.type === 'strongSequence' || String(token.type) === 'strikethroughSequence'
  ));
}

function delimiterProbe(context: TokenizerContext, construct: Construct, marker: string, preceding: Token[], rejected: Set<string>): Construct {
  return {
    tokenize(effects, paired, unpaired) {
      return construct.tokenize.call(context, effects, verify, unpaired);

      function verify(code: Code): State | undefined {
        const closer = context.events[context.events.length - 1][1];
        const width = closer.end.offset - closer.start.offset;
        // Pairing uses the GFM tilde width or CommonMark's rule of three.
        const key = `${marker}:${marker === '_' ? width % 3 : width}:${!!closer._open}`;
        if (!closer._close || rejected.has(key)) return unpaired(code);
        if (closesSpan(context, preceding, closer)) return paired(code);
        rejected.add(key);
        return unpaired(code);
      }
    },
  };
}

const strikeProbeContexts = new WeakSet<TokenizerContext>();
const followingStrikeStarts = new WeakMap<TokenizerContext, { line: number; starts: Set<number> }>();

function followingStrikeProbe(context: TokenizerContext, opener: number): Construct {
  return {
    tokenize(effects, matched, unmatched) {
      const first = context.events[0]?.[1].start;
      effects.enter(itemLinkToken);
      return scanLine;

      function scanLine(code: Code): State | undefined {
        if (code !== null && code > -3) {
          effects.consume(code);
          return scanLine;
        }
        const slice = effects.exit(itemLinkToken);
        const line = slice.start.line;
        const start = first?.line === line ? first : slice.start;
        // A table cell is its own inline stream. Parse to the end of that line
        // so escapes, code, and other Markdown can participate in pairing.
        const probe = context.parser.text(start);
        strikeProbeContexts.add(probe);
        const events = probe.write([...context.sliceStream({ ...slice, start }), null]);
        const starts = new Set(events.flatMap(([event, token]) => event === 'enter' && String(token.type) === 'strikethrough'
          ? [token.start.offset] : []));
        followingStrikeStarts.set(context, { line, starts });
        return (starts.has(opener) ? matched : unmatched)(code);
      }
    },
  };
}

const itemLinkConstruct: Construct = {
  name: itemLinkText,
  tokenize(effects, ok, nok) {
    const context = this;
    let value = '';
    let remaining = 0;
    return effects.check({
      tokenize(lookahead, found, failed) {
        lookahead.enter(itemLinkToken);
        return function scan(code) {
          if (value.length < itemLinkPrefix.length && code !== itemLinkPrefix.charCodeAt(value.length)) return failed(code);
          if (code === null || code <= 32 || /[<>\[\]()|*`\\]/.test(String.fromCharCode(code))) {
            lookahead.exit(itemLinkToken);
            return found(code);
          }
          if (value.length >= 40000) return failed(code);
          value += String.fromCharCode(code);
          lookahead.consume(code);
          return scan;
        };
      },
    }, inspectDelimiters, nok);

    function inspectDelimiters(code: Code): State | undefined {
      const idKey = '&id=';
      const idStart = value.indexOf(idKey);
      if (idStart < 0) return nok(code);
      const idOffset = idStart + idKey.length;
      const validPrefix = (end: number) => findItemLinks(value.slice(0, end)).some(link => link.start === 0);
      const firstTilde = value.indexOf('~', idOffset);
      const hasTildeSuffix = firstTilde >= 0 && validPrefix(firstTilde);
      const fallback = validPrefix(value.length) || hasTildeSuffix ? value.length : 0;
      const runs = value.slice(idOffset).matchAll(/_+|~+/g);
      let run = runs.next().value;
      if (!run) return finish(code);
      const preceding = precedingDelimiters(context);
      const markers = new Set(preceding.filter(token => token._open).map(token => context.sliceSerialize(token).charAt(0)));
      if (!markers.has('_') && !markers.has('~')) return finish(code);

      let offset = 0;
      const rejected = new Set<string>();
      return effects.check({
        tokenize(lookahead, found, failed) {
          lookahead.enter(itemLinkToken);
          return function seek(code) {
            if (!run) return failed(code);
            if (offset === idOffset + run.index) {
              const marker = run[0].charAt(0);
              const construct = markers.has(marker) ? delimiterConstruct(context, marker) : undefined;
              run = runs.next().value;
              if (construct) return lookahead.check(delimiterProbe(context, construct, marker, preceding, rejected), matched, consume)(code);
            }
            return consume(code);

            function matched(code: Code): State | undefined {
              if (!validPrefix(offset)) return failed(code);
              remaining = offset;
              lookahead.exit(itemLinkToken);
              return found(code);
            }

            function consume(code: Code): State {
              offset++;
              lookahead.consume(code);
              return seek;
            }
          };
        },
      }, start, finish)(code);

      function finish(code: Code): State | undefined {
        remaining = fallback;
        if (!hasTildeSuffix) return remaining ? start(code) : nok(code);
        // Give the native parser tentative openers during the probe. In the
        // real parse an unmatched run must stay with the full malformed URI.
        if (strikeProbeContexts.has(context)) return releaseOpener(code);
        const { line, offset } = context.now();
        const opener = offset + firstTilde;
        const cached = followingStrikeStarts.get(context);
        if (cached?.line === line) return cached.starts.has(opener) ? releaseOpener(code) : start(code);
        return effects.check(followingStrikeProbe(context, opener), releaseOpener, start)(code);
      }

      function releaseOpener(code: Code): State | undefined {
        remaining = firstTilde;
        return start(code);
      }
    }

    function start(code: Code): State | undefined {
      effects.enter(itemLinkToken);
      return consume(code);
    }

    function consume(code: Code): State | undefined {
      if (remaining === 0) {
        effects.exit(itemLinkToken);
        return ok(code);
      }
      remaining--;
      effects.consume(code);
      return consume;
    }
  },
};

/** Protect canonical item URI text from GFM's tilde and www tokenizers. */
export function remarkItemLinkGuard(this: { data(): object }) {
  const data = this.data() as Record<string, unknown>;
  const extensions = (data.micromarkExtensions ??= []) as unknown[];
  const fromMarkdown = (data.fromMarkdownExtensions ??= []) as Extension[];
  fromMarkdown.push(itemLinkFromMarkdown);
  extensions.push({ text: { 97: itemLinkConstruct } });
  return restoreItemLinkText;
}
