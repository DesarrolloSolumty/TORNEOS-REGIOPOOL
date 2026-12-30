import { formatPlace } from "./format";
import type {
  BracketDefinition,
  BracketSize,
  MatchNode,
  PlaceBand,
  RoundMeta,
  SlotSource,
} from "./types";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Tabla histórica. El cuadro ya no la usa: la línea 1 es la de arriba y un hueco es Pase. */
export function seedPositions(size: number): number[] {
  let positions = [1];
  for (let n = 1; n < size; n <<= 1) {
    const next: number[] = [];
    const sum = n * 2 + 1;
    for (const seed of positions) next.push(seed, sum - seed);
    positions = next;
  }
  return positions;
}

/** Invierte de dos en dos: 0,1,2,3… → 1,0,3,2… En un solo partido no hay a dónde cruzar. */
export function crossedDropOrder(count: number): number[] {
  if (count <= 1) return [0];
  const order: number[] = [];
  for (let i = 0; i < count; i += 2) order.push(i + 1, i);
  return order;
}

export function eliminationBands(size: BracketSize): PlaceBand[] {
  const rounds = 2 * (Math.log2(size) - 1);
  let worst = size;
  const bands: PlaceBand[] = [];
  for (let i = 0; i < rounds; i += 1) {
    const count = size / 2 ** (Math.floor(i / 2) + 2);
    const from = worst - count + 1;
    bands.push({ from, to: worst });
    worst = from - 1;
  }
  return bands;
}

function emptyNode(partial: Omit<MatchNode, "winnerTo" | "loserTo" | "eliminatesToPlace" | "dropLabel"> & {
  dropLabel?: string | null;
  eliminatesToPlace?: PlaceBand | null;
}): MatchNode {
  return {
    winnerTo: null,
    loserTo: null,
    eliminatesToPlace: partial.eliminatesToPlace ?? null,
    dropLabel: partial.dropLabel ?? null,
    ...partial,
  };
}

function linkFeeds(nodes: MatchNode[]) {
  const byId: Record<string, MatchNode> = {};
  for (const node of nodes) byId[node.id] = node;
  for (const node of nodes) {
    node.sources.forEach((source, slot) => {
      if ((source.kind !== "winner" && source.kind !== "loser") || !source.matchId) return;
      const from = byId[source.matchId];
      if (!from) throw new Error(`Fuente inexistente ${source.matchId} → ${node.id}`);
      const feed = { matchId: node.id, slot: slot as 0 | 1 };
      if (source.kind === "winner") {
        if (from.winnerTo) throw new Error(`Doble avance de ganador en ${from.id}`);
        from.winnerTo = feed;
      } else {
        if (from.loserTo) throw new Error(`Doble caída de perdedor en ${from.id}`);
        from.loserTo = feed;
      }
    });
  }
  return byId;
}

export function generateBracket(size: BracketSize): BracketDefinition {
  if (size === 8) throw new Error("La doble eliminación empieza en 16.");
  const rounds = Math.log2(size);
  const nodes: MatchNode[] = [];
  const winnersRounds: RoundMeta[] = [];
  const losersRounds: RoundMeta[] = [];

  for (let r = 0; r < rounds; r += 1) {
    const count = size / 2 ** (r + 1);
    const letter = LETTERS[r] ?? `R${r}`;
    const isLast = r === rounds - 1;
    const title = isLast ? "Final de ganadores" : `Ganadores ${letter}`;
    const ids: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const id = `W-${letter}-${i + 1}`;
      const sources: [SlotSource, SlotSource] =
        r === 0
          ? [
              { kind: "seed", position: i * 2 },
              { kind: "seed", position: i * 2 + 1 },
            ]
          : [
              { kind: "winner", matchId: `W-${LETTERS[r - 1]}-${i * 2 + 1}` },
              { kind: "winner", matchId: `W-${LETTERS[r - 1]}-${i * 2 + 2}` },
            ];
      nodes.push(
        emptyNode({
          id,
          side: "winners",
          roundIndex: r,
          roundCode: letter,
          index: i,
          label: `${letter}${i + 1}`,
          columnLabel: title,
          sources,
        }),
      );
      ids.push(id);
    }
    winnersRounds.push({
      side: "winners",
      roundIndex: r,
      title,
      subtitle: isLast ? "El ganador pasa a la gran final" : null,
      matchIds: ids,
    });
  }

  const bands = eliminationBands(size);
  const losersRoundCount = bands.length;
  const aCount = size / 2;

  for (let r = 0; r < losersRoundCount; r += 1) {
    const count = bands[r].to - bands[r].from + 1;
    const isFinal = r === losersRoundCount - 1;
    const isDrop = r % 2 === 1;
    const winnersRoundIndex = isDrop ? (r + 1) / 2 : -1;
    const dropLetter = isDrop ? (LETTERS[winnersRoundIndex] ?? "?") : "";
    const title = isFinal ? "3ro" : isDrop ? `Caen de ${dropLetter}` : r === 0 ? "Cruce de A" : "Cruce";
    const ids: string[] = [];
    const perm = isDrop ? crossedDropOrder(count) : [];

    for (let i = 0; i < count; i += 1) {
      const id = `L-${r + 1}-${i + 1}`;
      let sources: [SlotSource, SlotSource];
      let label: string;
      let dropLabel: string | null = null;

      if (r === 0) {
        const high = aCount - 2 * i;
        const low = high - 1;
        sources = [
          { kind: "loser", matchId: `W-A-${high}` },
          { kind: "loser", matchId: `W-A-${low}` },
        ];
        label = `A${high}/A${low}`;
      } else if (isDrop) {
        const fromIndex = perm[i] ?? i;
        const fromNumber = fromIndex + 1;
        dropLabel = `Perdedor ${dropLetter}${fromNumber}`;
        sources = [
          { kind: "winner", matchId: `L-${r}-${i + 1}` },
          { kind: "loser", matchId: `W-${dropLetter}-${fromNumber}` },
        ];
        label = isFinal ? "3ro" : dropLabel;
      } else {
        sources = [
          { kind: "winner", matchId: `L-${r}-${i * 2 + 1}` },
          { kind: "winner", matchId: `L-${r}-${i * 2 + 2}` },
        ];
        label = `P${r + 1}-${i + 1}`;
      }

      nodes.push(
        emptyNode({
          id,
          side: "losers",
          roundIndex: r,
          roundCode: isFinal ? "3ro" : `L${r + 1}`,
          index: i,
          label,
          columnLabel: title,
          sources,
          dropLabel,
          eliminatesToPlace: bands[r],
        }),
      );
      ids.push(id);
    }

    losersRounds.push({
      side: "losers",
      roundIndex: r,
      title,
      subtitle: `Salen ${formatPlace(bands[r].from, bands[r].to)}`,
      matchIds: ids,
    });
  }

  const winnersFinalId = winnersRounds[winnersRounds.length - 1]?.matchIds[0];
  const losersFinalId = losersRounds[losersRounds.length - 1]?.matchIds[0];
  if (!winnersFinalId || !losersFinalId) throw new Error("Cuadro incompleto");

  nodes.push(
    emptyNode({
      id: "GF",
      side: "grand",
      roundIndex: 0,
      roundCode: "GF",
      index: 0,
      label: "Final",
      columnLabel: "Gran final",
      sources: [
        { kind: "winner", matchId: winnersFinalId },
        { kind: "winner", matchId: losersFinalId },
      ],
      eliminatesToPlace: { from: 2, to: 2 },
    }),
  );

  nodes.push(
    emptyNode({
      id: "GFR",
      side: "reset",
      roundIndex: 0,
      roundCode: "GFR",
      index: 0,
      label: "Revancha",
      columnLabel: "Gran final · revancha",
      sources: [
        { kind: "seed", position: -1 },
        { kind: "seed", position: -1 },
      ],
      eliminatesToPlace: { from: 2, to: 2 },
    }),
  );

  const byId = linkFeeds(nodes);

  for (const round of winnersRounds) {
    for (const id of round.matchIds) {
      const node = byId[id];
      if (!node?.winnerTo || !node.loserTo) throw new Error(`Ganadores sin enlace: ${id}`);
    }
  }
  for (const round of losersRounds) {
    for (const id of round.matchIds) {
      const node = byId[id];
      if (!node?.winnerTo) throw new Error(`Perdedores sin avance: ${id}`);
    }
  }

  return {
    size,
    matches: nodes,
    byId,
    winnersRounds,
    losersRounds,
    grandFinalId: "GF",
    resetFinalId: "GFR",
    losersFinalId,
    winnersFinalId,
  };
}
