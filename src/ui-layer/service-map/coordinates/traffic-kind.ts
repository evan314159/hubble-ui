import { Verdict } from '~/domain/hubble';
import { Link } from '~/domain/link';

// NOTE: Every sender->receiver pair is drawn as up to two separate lines:
// NOTE: one for traffic that got through and one for traffic that was
// NOTE: blocked (dropped / errored). Each is its own ELK edge, so the layout
// NOTE: routes them side by side instead of one red line hiding whether
// NOTE: anything is getting through at all.
export enum TrafficKind {
  Allowed = 'allowed',
  Blocked = 'blocked',
}

export const TRAFFIC_KINDS: TrafficKind[] = [TrafficKind.Allowed, TrafficKind.Blocked];

export function isBlockedVerdict(v: Verdict): boolean {
  return v === Verdict.Dropped || v === Verdict.Error;
}

export function trafficKindOf(v: Verdict): TrafficKind {
  return isBlockedVerdict(v) ? TrafficKind.Blocked : TrafficKind.Allowed;
}

export interface KindLink {
  link: Link;
  // NOTE: Only the verdicts of this link that belong to this kind -- a link
  // NOTE: (one port) that has seen both forwarded and dropped flows shows up
  // NOTE: on both lines, each with its own half of the verdicts.
  verdicts: Set<Verdict>;
}

// NOTE: Partitions one sender->receiver pair's links by traffic kind. Kinds
// NOTE: with no links are left out, so a pair with only allowed traffic still
// NOTE: gets exactly one line.
export function splitLinksByKind(links: Iterable<Link>): Map<TrafficKind, KindLink[]> {
  const out = new Map<TrafficKind, KindLink[]>();

  for (const link of links) {
    const byKind = new Map<TrafficKind, Set<Verdict>>();

    link.verdicts.forEach(v => {
      const kind = trafficKindOf(v);
      if (!byKind.has(kind)) byKind.set(kind, new Set());
      byKind.get(kind)!.add(v);
    });

    byKind.forEach((verdicts, kind) => {
      if (!out.has(kind)) out.set(kind, []);
      out.get(kind)!.push({ link, verdicts });
    });
  }

  return out;
}
