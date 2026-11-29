import { Verdict } from '~/domain/hubble';
import { Link } from '~/domain/link';

import { buildElkGraph, createElk, edgeRouteKey, flattenElkLayout } from '../elk-graph';
import { TrafficKind, splitLinksByKind } from '../traffic-kind';

const link = (port: number, ...verdicts: Verdict[]) =>
  ({ destinationPort: port, verdicts: new Set(verdicts) }) as unknown as Link;

describe('splitLinksByKind', () => {
  test('separates allowed from dropped/errored traffic', () => {
    const fwd = link(80, Verdict.Forwarded);
    const drop = link(443, Verdict.Dropped);
    const err = link(53, Verdict.Error);

    const byKind = splitLinksByKind([fwd, drop, err]);

    expect(byKind.get(TrafficKind.Allowed)!.map(kl => kl.link)).toEqual([fwd]);
    expect(byKind.get(TrafficKind.Blocked)!.map(kl => kl.link)).toEqual([drop, err]);
  });

  test('a link with mixed verdicts goes on both lines with only its own verdicts', () => {
    const mixed = link(80, Verdict.Forwarded, Verdict.Dropped);
    const byKind = splitLinksByKind([mixed]);

    expect(byKind.get(TrafficKind.Allowed)![0].verdicts).toEqual(new Set([Verdict.Forwarded]));
    expect(byKind.get(TrafficKind.Blocked)![0].verdicts).toEqual(new Set([Verdict.Dropped]));
  });

  test('a pair with only allowed traffic has no blocked entry', () => {
    expect(splitLinksByKind([link(80, Verdict.Forwarded)]).has(TrafficKind.Blocked)).toBe(false);
  });
});

describe('buildElkGraph: allowed and blocked edges between the same pair', () => {
  test('get their own, separate routes', async () => {
    const nodes = [
      { id: 'a', w: 120, h: 40, namespace: 'ns' },
      { id: 'b', w: 120, h: 40, namespace: 'ns' },
    ];
    const edges = [
      { sender: 'a', receiver: 'b', kind: TrafficKind.Allowed },
      { sender: 'a', receiver: 'b', kind: TrafficKind.Blocked },
    ];

    const { edgeRoutes } = flattenElkLayout(await createElk().layout(buildElkGraph(nodes, edges)));
    const allowed = edgeRoutes.get(edgeRouteKey('a', 'b', TrafficKind.Allowed));
    const blocked = edgeRoutes.get(edgeRouteKey('a', 'b', TrafficKind.Blocked));

    expect(allowed).toBeDefined();
    expect(blocked).toBeDefined();
    expect(blocked).not.toEqual(allowed);
  });
});
