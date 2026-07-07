import { IonContent, IonIcon, IonPage } from "@ionic/react";
import {
  arrowBackOutline,
  barChartOutline,
  cashOutline,
  closeOutline,
  enterOutline,
  homeOutline,
  peopleOutline,
  phonePortraitOutline,
  person,
  personCircleOutline,
  play,
  trophyOutline
} from "ionicons/icons";
import { useEffect, useMemo, useRef, useState } from "react";

type Screen = "main" | "setup" | "poker" | "lobby" | "join" | "players" | "game";
type MainTab = "home" | "profile" | "stats";
type StackUnit = "chips" | "dollars";
type TableMode = "single" | "lobby";
export type Street = "preflop" | "flop" | "turn" | "river" | "showdown" | "complete";

export type GamePlayer = {
  committed: number;
  folded: boolean;
  invested: number;
  name: string;
  stack: number;
};

export type GameState = {
  activeIndex: number | null;
  acted: boolean[];
  bigBlindIndex: number;
  currentBet: number;
  dealerIndex: number;
  handNumber: number;
  history: string[];
  message: string;
  players: GamePlayer[];
  pot: number;
  smallBlindIndex: number;
  street: Street;
};

export type SidePot = {
  amount: number;
  eligibleIndexes: number[];
  label: string;
};

const avatarOptions = [
  { alt: "Cyan chip", src: "/assets/pfp-cyan.webp" },
  { alt: "Green chip", src: "/assets/pfp-green.webp" },
  { alt: "Red chip", src: "/assets/pfp-red.webp" },
  { alt: "Purple chip", src: "/assets/pfp-purple.webp" },
  { alt: "Blue chip", src: "/assets/pfp-blue.webp" },
  { alt: "Yellow chip", src: "/assets/pfp-yellow.webp" }
];

const streetLabels: Record<Street, string> = {
  complete: "Hand complete",
  flop: "Flop",
  preflop: "Preflop",
  river: "River",
  showdown: "Showdown",
  turn: "Turn"
};

type RangeStepperProps = {
  ariaLabel: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
};

function clampValue(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function RangeStepper({ ariaLabel, max, min, onChange, value }: RangeStepperProps) {
  const holdTimer = useRef<number | null>(null);
  const repeatTimer = useRef<number | null>(null);
  const pressFeedbackTimer = useRef<number | null>(null);
  const valueRef = useRef(value);
  const didHold = useRef(false);
  const [pressedDirection, setPressedDirection] = useState<-1 | 1 | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      clearRepeatTimer();
      clearPressFeedbackTimer();
    };
  }, []);

  function clearHoldTimer() {
    if (holdTimer.current === null) return;

    window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  }

  function clearRepeatTimer() {
    if (repeatTimer.current === null) return;

    window.clearInterval(repeatTimer.current);
    repeatTimer.current = null;
  }

  function clearPressFeedbackTimer() {
    if (pressFeedbackTimer.current === null) return;

    window.clearTimeout(pressFeedbackTimer.current);
    pressFeedbackTimer.current = null;
  }

  function applyDelta(direction: -1 | 1, amount: number) {
    const nextValue = clampValue(valueRef.current + direction * amount, min, max);
    valueRef.current = nextValue;
    onChange(nextValue);
  }

  function startStep(direction: -1 | 1) {
    clearHoldTimer();
    clearRepeatTimer();
    clearPressFeedbackTimer();
    setPressedDirection(direction);
    didHold.current = false;
    holdTimer.current = window.setTimeout(() => {
      didHold.current = true;
      applyDelta(direction, 5);
      repeatTimer.current = window.setInterval(() => {
        applyDelta(direction, 5);
      }, 300);
      holdTimer.current = null;
    }, 1000);
  }

  function finishStep(direction: -1 | 1) {
    const shouldApplyShortStep = !didHold.current;

    clearHoldTimer();
    clearRepeatTimer();
    if (shouldApplyShortStep) {
      applyDelta(direction, 1);
      pressFeedbackTimer.current = window.setTimeout(() => {
        setPressedDirection(null);
        pressFeedbackTimer.current = null;
      }, 120);
    } else {
      setPressedDirection(null);
    }
    didHold.current = false;
  }

  function cancelStep() {
    clearHoldTimer();
    clearRepeatTimer();
    clearPressFeedbackTimer();
    setPressedDirection(null);
    didHold.current = false;
  }

  function renderButton(direction: -1 | 1) {
    const action = direction === -1 ? "Decrease" : "Increase";

    return (
      <button
        aria-label={`${action} ${ariaLabel}`}
        className="range-step-button"
        data-pressed={pressedDirection === direction ? "true" : undefined}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          applyDelta(direction, 1);
        }}
        onBlur={cancelStep}
        onPointerCancel={cancelStep}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          startStep(direction);
        }}
        onPointerLeave={cancelStep}
        onPointerUp={() => finishStep(direction)}
        type="button"
      >
        {direction === -1 ? "<" : ">"}
      </button>
    );
  }

  return (
    <div className="range-stepper">
      {renderButton(-1)}
      <input
        aria-label={ariaLabel}
        className="range-control"
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        step={1}
        type="range"
        value={clampValue(value, min, max)}
      />
      {renderButton(1)}
    </div>
  );
}

export function formatNumber(value: number) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function renderHistoryEntry(entry: string) {
  const actionClassNames: Record<string, string> = {
    bb: "history-action-blind",
    bets: "history-action-raise",
    calls: "history-action-call",
    checks: "history-action-call",
    folds: "history-action-fold",
    raises: "history-action-raise",
    sb: "history-action-blind",
    split: "history-action-win",
    wins: "history-action-win"
  };
  const cleanedEntry = entry.replace(/[.]+$/u, "");
  const parts = cleanedEntry.split(/(\s+)/u);
  let previousWord = "";

  return parts.map((part, index) => {
    if (/^\s+$/u.test(part)) return part;

    const normalizedPart = part.replace(/[.,:;!?]+$/u, "");
    const normalizedAction = normalizedPart.toLowerCase();
    const isAmount =
      /^\d+(?:\.\d+)*$/u.test(normalizedPart) &&
      ["bets", "calls", "raises", "to", "wins"].includes(previousWord);
    const className = isAmount
      ? "history-number"
      : actionClassNames[normalizedAction];
    previousWord = normalizedAction;

    return (
      <span className={className} key={`${part}-${index}`}>
        {part}
      </span>
    );
  });
}

export function nextStreet(street: Street): Street {
  if (street === "preflop") return "flop";
  if (street === "flop") return "turn";
  if (street === "turn") return "river";
  return "showdown";
}

export function getCommunityCardCount(street: Street) {
  if (street === "flop") return 3;
  if (street === "turn") return 4;
  if (street === "river" || street === "showdown" || street === "complete") return 5;
  return 0;
}

export function getNextPlayerIndex(players: GamePlayer[], startIndex: number) {
  for (let offset = 1; offset <= players.length; offset += 1) {
    const index = (startIndex + offset) % players.length;
    const player = players[index];

    if (!player.folded && player.stack > 0) {
      return index;
    }
  }

  return null;
}

export function getFirstPostflopIndex(players: GamePlayer[], dealerIndex: number) {
  return getNextPlayerIndex(players, dealerIndex);
}

function getStackedPlayerIndexes(players: GamePlayer[]) {
  return players
    .map((player, index) => ({ index, player }))
    .filter(({ player }) => player.stack > 0)
    .map(({ index }) => index);
}

function getNextStackedPlayerIndex(
  players: GamePlayer[],
  startIndex: number,
  includeStart = false
) {
  if (players.length === 0) return null;

  const initialOffset = includeStart ? 0 : 1;

  for (let offset = initialOffset; offset < players.length + initialOffset; offset += 1) {
    const index = (startIndex + offset + players.length) % players.length;

    if (players[index].stack > 0) {
      return index;
    }
  }

  return null;
}

function postBlind(players: GamePlayer[], index: number, amount: number) {
  const paid = Math.min(players[index].stack, amount);
  players[index] = {
    ...players[index],
    committed: paid,
    invested: players[index].invested + paid,
    stack: players[index].stack - paid
  };
  return paid;
}

export function buildSidePots(players: GamePlayer[]): SidePot[] {
  const contributionLevels = Array.from(
    new Set(players.map((player) => player.invested).filter((amount) => amount > 0))
  ).sort((firstAmount, secondAmount) => firstAmount - secondAmount);
  const sidePots: SidePot[] = [];
  let previousLevel = 0;

  contributionLevels.forEach((level) => {
    const contributorIndexes = players
      .map((player, index) => ({ index, player }))
      .filter(({ player }) => player.invested >= level)
      .map(({ index }) => index);
    const eligibleIndexes = contributorIndexes.filter((index) => !players[index].folded);
    const amount = (level - previousLevel) * contributorIndexes.length;

    if (amount > 0 && eligibleIndexes.length > 0) {
      sidePots.push({
        amount,
        eligibleIndexes,
        label: sidePots.length === 0 ? "Main pot" : `Side pot ${sidePots.length}`
      });
    }

    previousLevel = level;
  });

  return sidePots;
}

function getAwardableSidePots(state: GameState): SidePot[] {
  const sidePots = buildSidePots(state.players);
  const sidePotTotal = sidePots.reduce((total, sidePot) => total + sidePot.amount, 0);

  if (sidePots.length > 0 && sidePotTotal === state.pot) {
    return sidePots;
  }

  return [
    {
      amount: state.pot,
      eligibleIndexes: state.players
        .map((player, index) => ({ index, player }))
        .filter(({ player }) => !player.folded)
        .map(({ index }) => index),
      label: "Pot"
    }
  ];
}

export function hasEnoughPlayersForNextHand(state: GameState) {
  return state.players.filter((player) => player.stack > 0).length >= 2;
}

export function createHand(
  names: string[],
  startingStack: number,
  smallBlind: number,
  dealerIndex = 0,
  existingStacks?: number[],
  handNumber = 1,
  openingHistory: string[] = []
): GameState {
  const players = names.map((name, index) => ({
    committed: 0,
    folded: (existingStacks?.[index] ?? startingStack) <= 0,
    invested: 0,
    name: name.trim() || `Player ${index + 1}`,
    stack: existingStacks?.[index] ?? startingStack
  }));
  const stackedIndexes = getStackedPlayerIndexes(players);

  if (stackedIndexes.length < 2) {
    const winnerIndex = stackedIndexes[0] ?? 0;
    const message =
      stackedIndexes.length === 1
        ? `${players[winnerIndex].name} is the last player with chips`
        : "No players have chips";

    return {
      activeIndex: null,
      acted: Array(players.length).fill(true),
      bigBlindIndex: winnerIndex,
      currentBet: 0,
      dealerIndex: winnerIndex,
      handNumber,
      history: [message],
      message,
      players,
      pot: 0,
      smallBlindIndex: winnerIndex,
      street: "complete"
    };
  }

  const resolvedDealerIndex =
    getNextStackedPlayerIndex(players, dealerIndex, true) ?? stackedIndexes[0];
  const smallBlindIndex =
    stackedIndexes.length === 2
      ? resolvedDealerIndex
      : getNextStackedPlayerIndex(players, resolvedDealerIndex) ?? stackedIndexes[0];
  const bigBlindIndex =
    getNextStackedPlayerIndex(players, smallBlindIndex) ?? stackedIndexes[1];
  const pot =
    postBlind(players, smallBlindIndex, smallBlind) +
    postBlind(players, bigBlindIndex, smallBlind * 2);
  const preflopStart =
    stackedIndexes.length === 2
      ? smallBlindIndex
      : getNextStackedPlayerIndex(players, bigBlindIndex) ?? smallBlindIndex;
  const blindMessage = `${players[smallBlindIndex].name} SB / ${players[bigBlindIndex].name} BB`;

  return {
    activeIndex: preflopStart,
    acted: Array(players.length).fill(false),
    bigBlindIndex,
    currentBet: smallBlind * 2,
    dealerIndex: resolvedDealerIndex,
    handNumber,
    history: [...openingHistory, blindMessage].slice(0, 6),
    message: blindMessage,
    players,
    pot,
    smallBlindIndex,
    street: "preflop"
  };
}

export function createNextHandFromState(state: GameState, startingStack: number, smallBlind: number) {
  const nextDealerIndex = (state.dealerIndex + 1) % state.players.length;
  const previousResult = state.message && state.message !== "Pot awarded" ? state.message : null;

  return createHand(
    state.players.map((player) => player.name),
    startingStack,
    smallBlind,
    nextDealerIndex,
    state.players.map((player) => player.stack),
    state.handNumber + 1,
    previousResult ? [previousResult] : []
  );
}

export function resolveNextState(state: GameState): GameState {
  const contesting = state.players
    .map((player, index) => ({ index, player }))
    .filter(({ player }) => !player.folded);

  if (contesting.length === 1) {
    const winnerIndex = contesting[0].index;
    const players = state.players.map((player, index) =>
      index === winnerIndex ? { ...player, stack: player.stack + state.pot } : player
    );

    return {
      ...state,
      activeIndex: null,
      history: [`${players[winnerIndex].name} wins ${formatNumber(state.pot)} chips`],
      message: `${players[winnerIndex].name} wins ${formatNumber(state.pot)} chips`,
      players,
      pot: 0,
      street: "complete"
    };
  }

  const actionIndexes = state.players
    .map((player, index) => ({ index, player }))
    .filter(({ player }) => !player.folded && player.stack > 0)
    .map(({ index }) => index);
  const canSkipSingleActionablePlayer = actionIndexes.length <= 1 && state.currentBet === 0;

  if (
    actionIndexes.length > 0 &&
    !canSkipSingleActionablePlayer &&
    !actionIndexes.every(
      (index) => state.acted[index] && state.players[index].committed === state.currentBet
    )
  ) {
    const startIndex = state.activeIndex ?? state.dealerIndex;

    for (let offset = 1; offset <= state.players.length; offset += 1) {
      const index = (startIndex + offset) % state.players.length;
      const player = state.players[index];

      if (
        !player.folded &&
        player.stack > 0 &&
        (!state.acted[index] || player.committed < state.currentBet)
      ) {
        return { ...state, activeIndex: index };
      }
    }
  }

  const street = nextStreet(state.street);

  if (street === "showdown") {
    const message = "Select the winner or split the pot";

    return {
      ...state,
      activeIndex: null,
      currentBet: 0,
      history: [],
      message,
      players: state.players.map((player) => ({ ...player, committed: 0 })),
      street
    };
  }

  const resetPlayers = state.players.map((player) => ({ ...player, committed: 0 }));
  const activeIndex = getFirstPostflopIndex(resetPlayers, state.dealerIndex);
  const nextActionablePlayers = resetPlayers.filter(
    (player) => !player.folded && player.stack > 0
  ).length;
  const message = `${streetLabels[street]} is on the table`;

  const nextState = {
    ...state,
    activeIndex,
    acted: Array(state.players.length).fill(false),
    currentBet: 0,
    history: [message],
    message,
    players: resetPlayers,
    street
  };

  return activeIndex === null || nextActionablePlayers <= 1
    ? resolveNextState(nextState)
    : nextState;
}

function appendHistory(history: string[], message: string) {
  return [message, ...history].slice(0, 6);
}

export function getCallAmount(state: GameState) {
  if (state.activeIndex === null) return 0;

  return Math.max(0, state.currentBet - state.players[state.activeIndex].committed);
}

export function applyFold(state: GameState): GameState {
  if (state.activeIndex === null) return state;

  const message = `${state.players[state.activeIndex].name} folds`;
  const players = state.players.map((player, index) =>
    index === state.activeIndex ? { ...player, folded: true } : player
  );
  const acted = [...state.acted];
  acted[state.activeIndex] = true;

  return {
    ...state,
    acted,
    history: appendHistory(state.history, message),
    message,
    players
  };
}

export function applyCallOrCheck(state: GameState): GameState {
  if (state.activeIndex === null) return state;

  const callAmount = getCallAmount(state);
  const player = state.players[state.activeIndex];
  const paid = Math.min(player.stack, callAmount);
  const players = state.players.map((currentPlayer, index) =>
    index === state.activeIndex
      ? {
          ...currentPlayer,
          committed: currentPlayer.committed + paid,
          invested: currentPlayer.invested + paid,
          stack: currentPlayer.stack - paid
        }
      : currentPlayer
  );
  const acted = [...state.acted];
  acted[state.activeIndex] = true;
  const message =
    callAmount > 0
      ? `${player.name} calls ${formatNumber(paid)}`
      : `${player.name} checks`;

  return {
    ...state,
    acted,
    history: appendHistory(state.history, message),
    message,
    players,
    pot: state.pot + paid
  };
}

export function applyBetOrRaise(state: GameState, target: number, smallBlind: number): GameState {
  if (state.activeIndex === null) return state;

  const player = state.players[state.activeIndex];
  const minTarget = state.currentBet === 0 ? smallBlind : state.currentBet + smallBlind;
  const resolvedTarget = Math.max(minTarget, target);
  const paid = Math.min(player.stack, Math.max(0, resolvedTarget - player.committed));
  const nextCommitted = player.committed + paid;
  const didRaise = nextCommitted > state.currentBet;
  const players = state.players.map((currentPlayer, index) =>
    index === state.activeIndex
      ? {
          ...currentPlayer,
          committed: nextCommitted,
          invested: currentPlayer.invested + paid,
          stack: currentPlayer.stack - paid
        }
      : currentPlayer
  );
  const acted = didRaise ? Array(state.players.length).fill(false) : [...state.acted];
  acted[state.activeIndex] = true;
  const message = `${player.name} ${
    state.currentBet === 0 ? "bets" : "raises to"
  } ${formatNumber(nextCommitted)}`;

  return {
    ...state,
    acted,
    currentBet: Math.max(state.currentBet, nextCommitted),
    history: appendHistory(state.history, message),
    message,
    players,
    pot: state.pot + paid
  };
}

function distributePot(
  players: GamePlayer[],
  amount: number,
  winnerIndexes: number[]
) {
  if (amount <= 0 || winnerIndexes.length === 0) return players;

  const share = Math.floor(amount / winnerIndexes.length);
  const remainder = amount % winnerIndexes.length;

  return players.map((player, index) => {
    const winnerPosition = winnerIndexes.indexOf(index);

    if (winnerPosition === -1) return player;

    return {
      ...player,
      stack: player.stack + share + (winnerPosition === 0 ? remainder : 0)
    };
  });
}

export function applyAwardSidePot(
  state: GameState,
  sidePot: SidePot,
  winnerIndexes: number[]
): GameState {
  const eligibleWinnerIndexes = winnerIndexes.filter((index) =>
    sidePot.eligibleIndexes.includes(index)
  );

  if (eligibleWinnerIndexes.length === 0) return state;

  const players = distributePot(state.players, sidePot.amount, eligibleWinnerIndexes);
  const message =
    eligibleWinnerIndexes.length === 1
      ? `${players[eligibleWinnerIndexes[0]].name} wins ${sidePot.label}`
      : `${sidePot.label} is split`;

  return {
    ...state,
    history: appendHistory(state.history, message),
    message,
    players,
    pot: Math.max(0, state.pot - sidePot.amount)
  };
}

export function applyAwardPot(state: GameState, winnerIndexes: number[]): GameState {
  if (winnerIndexes.length === 0) return state;

  const pots = getAwardableSidePots(state);
  const players = pots.reduce((currentPlayers, sidePot) => {
    const eligibleWinnerIndexes = winnerIndexes.filter((index) =>
      sidePot.eligibleIndexes.includes(index)
    );
    const resolvedWinners =
      eligibleWinnerIndexes.length > 0 ? eligibleWinnerIndexes : sidePot.eligibleIndexes;

    return distributePot(currentPlayers, sidePot.amount, resolvedWinners);
  }, state.players);
  const message =
    winnerIndexes.length === 1
      ? `${players[winnerIndexes[0]].name} wins the pot`
      : "The pot is split";

  return {
    ...state,
    activeIndex: null,
    history: [message],
    message,
    players,
    pot: 0,
    street: "complete"
  };
}

function App() {
  const [screen, setScreen] = useState<Screen>("main");
  const [activeTab, setActiveTab] = useState<MainTab>("home");
  const [username, setUsername] = useState("Player");
  const [selectedAvatar, setSelectedAvatar] = useState(0);
  const [players, setPlayers] = useState(6);
  const [chips, setChips] = useState(1500);
  const [stackUnit, setStackUnit] = useState<StackUnit>("chips");
  const [smallBlind, setSmallBlind] = useState(10);
  const [tableMode, setTableMode] = useState<TableMode>("single");
  const [roomCode, setRoomCode] = useState("CHIP-482");
  const [joinCode, setJoinCode] = useState("");
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [game, setGame] = useState<GameState | null>(null);
  const [betTarget, setBetTarget] = useState(0);
  const [selectedWinners, setSelectedWinners] = useState<number[]>([]);
  const [sidePotIndex, setSidePotIndex] = useState(0);
  const [sidePotPlan, setSidePotPlan] = useState<SidePot[]>([]);
  const [isBlindSheetOpen, setIsBlindSheetOpen] = useState(false);
  const [pendingSmallBlind, setPendingSmallBlind] = useState(smallBlind);

  const bigBlind = useMemo(() => smallBlind * 2, [smallBlind]);
  const maxSmallBlind = useMemo(() => Math.max(1, Math.floor(chips / 2)), [chips]);
  const totalChips = useMemo(() => players * chips, [players, chips]);
  const activePlayer = game?.activeIndex === null ? null : game?.players[game.activeIndex];
  const callAmount = game ? getCallAmount(game) : 0;
  const remainingPlayers = game?.players
    .map((player, index) => ({ index, player }))
    .filter(({ player }) => !player.folded) ?? [];
  const awardableSidePots =
    game?.street === "showdown" && sidePotPlan.length > 0
      ? sidePotPlan
      : game
        ? getAwardableSidePots(game)
        : [];
  const currentSidePot = awardableSidePots[sidePotIndex] ?? awardableSidePots[0];
  const winnerCandidates: { index: number; player: GamePlayer }[] =
    currentSidePot && game
      ? currentSidePot.eligibleIndexes
          .map((index) => ({ index, player: game.players[index] }))
          .filter(
            (candidate): candidate is { index: number; player: GamePlayer } =>
              Boolean(candidate.player)
          )
      : remainingPlayers;
  const finalWinner =
    game?.street === "complete" && !hasEnoughPlayersForNextHand(game)
      ? game.players.find((player) => player.stack > 0)
      : null;
  const orderedTablePlayers: {
    index: number;
    player: GamePlayer;
    role: string | null;
  }[] = game
    ? [
        game.smallBlindIndex,
        game.bigBlindIndex,
        ...Array.from({ length: game.players.length }, (_, offset) => {
          return (game.bigBlindIndex + offset + 1) % game.players.length;
        }).filter((index) => index !== game.smallBlindIndex && index !== game.bigBlindIndex)
      ].map((index) => {

        return {
          index,
          player: game.players[index],
          role:
            index === game.smallBlindIndex
              ? "SB"
              : index === game.bigBlindIndex
                ? "BB"
                : null
        };
      })
    : [];

  useEffect(() => {
    setSmallBlind((currentSmallBlind) =>
      Math.min(currentSmallBlind, maxSmallBlind)
    );
  }, [maxSmallBlind]);

  useEffect(() => {
    setPendingSmallBlind(smallBlind);
  }, [smallBlind]);

  useEffect(() => {
    if (screen !== "players") return;

    setPlayerNames((currentNames) =>
      Array.from({ length: players }, (_, index) => currentNames[index] ?? `Player ${index + 1}`)
    );
  }, [players, screen]);

  function changeStackUnit(unit: StackUnit) {
    setStackUnit(unit);
    setChips(unit === "chips" ? 1000 : 10);
  }

  function openSetup(mode: TableMode) {
    setTableMode(mode);
    if (mode === "lobby") {
      setRoomCode(`CHIP-${Math.floor(100 + Math.random() * 900)}`);
    }
    setScreen("setup");
  }

  function goBackFromSetup() {
    setScreen(tableMode === "lobby" ? "lobby" : "main");
  }

  function handleCreateTable() {
    if (tableMode === "single") {
      setPlayerNames(
        Array.from({ length: players }, (_, index) => playerNames[index] ?? `Player ${index + 1}`)
      );
      setScreen("players");
      return;
    }

    startGame(
      Array.from({ length: players }, (_, index) =>
        index === 0 ? username : `Seat ${index + 1}`
      )
    );
  }

  function startGame(names = playerNames) {
    const hand = createHand(names, chips, smallBlind);
    setGame(hand);
    setBetTarget(hand.currentBet * 2);
    setSelectedWinners([]);
    setSidePotIndex(0);
    setSidePotPlan([]);
    setScreen("game");
  }

  function updateGame(nextGame: GameState) {
    const resolved = resolveNextState(nextGame);
    if (resolved.street === "complete") {
      if (!hasEnoughPlayersForNextHand(resolved)) {
        setGame(resolved);
        setSelectedWinners([]);
        setSidePotIndex(0);
        setSidePotPlan([]);
        return;
      }

      const hand = createNextHandFromState(resolved, chips, smallBlind);
      setGame(hand);
      setBetTarget(hand.currentBet * 2);
      setSelectedWinners([]);
      setSidePotIndex(0);
      setSidePotPlan([]);
      return;
    }

    setGame(resolved);
    if (resolved.street === "showdown") {
      setSelectedWinners([]);
      setSidePotIndex(0);
      setSidePotPlan(getAwardableSidePots(resolved));
    }
    if (resolved.activeIndex !== null) {
      setBetTarget(Math.max(resolved.currentBet + smallBlind, smallBlind));
    }
  }

  function foldActivePlayer() {
    if (!game || game.activeIndex === null) return;

    updateGame(applyFold(game));
  }

  function callOrCheck() {
    if (!game || game.activeIndex === null) return;

    updateGame(applyCallOrCheck(game));
  }

  function betOrRaise() {
    if (!game || game.activeIndex === null) return;

    updateGame(applyBetOrRaise(game, betTarget, smallBlind));
  }

  function openBlindSheet() {
    setPendingSmallBlind(smallBlind);
    setIsBlindSheetOpen(true);
  }

  function confirmBlindChange() {
    const nextSmallBlind = Math.min(
      maxSmallBlind,
      Math.max(1, Math.round(pendingSmallBlind))
    );

    setSmallBlind(nextSmallBlind);
    setPendingSmallBlind(nextSmallBlind);
    setBetTarget((currentTarget) =>
      Math.max(currentTarget, game?.currentBet ? game.currentBet + nextSmallBlind : nextSmallBlind)
    );
    setIsBlindSheetOpen(false);
  }

  function awardPot(winnerIndexes: number[]) {
    if (!game || winnerIndexes.length === 0) return;

    const sidePot = awardableSidePots[sidePotIndex];

    if (!sidePot) return;

    const awardedState = applyAwardSidePot(game, sidePot, winnerIndexes);

    if (sidePotIndex < awardableSidePots.length - 1) {
      setGame(awardedState);
      setSelectedWinners([]);
      setSidePotIndex((currentIndex) => currentIndex + 1);
      return;
    }

    const completedState: GameState = {
      ...awardedState,
      activeIndex: null,
      history: [],
      message: awardedState.message,
      pot: 0,
      street: "complete"
    };

    if (!hasEnoughPlayersForNextHand(completedState)) {
      setGame(completedState);
      setSelectedWinners([]);
      setSidePotIndex(0);
      setSidePotPlan([]);
      return;
    }

    const hand = createNextHandFromState(completedState, chips, smallBlind);

    setGame(hand);
    setBetTarget(hand.currentBet * 2);
    setSelectedWinners([]);
    setSidePotIndex(0);
    setSidePotPlan([]);
  }

  function startNextHand() {
    if (!game) return;

    const hand = createNextHandFromState(game, chips, smallBlind);
    setGame(hand);
    setBetTarget(hand.currentBet * 2);
    setSelectedWinners([]);
    setSidePotIndex(0);
    setSidePotPlan([]);
  }

  return (
    <IonPage>
      <IonContent fullscreen className="app-shell">
        <main className="screen-frame">
          {screen === "main" ? (
            <>
              {activeTab === "home" && (
                <section className="home-screen" aria-labelledby="home-title">
                  <div className="hero-layout">
                    <div className="hero-copy">
                      <div
                        aria-label="Chiply"
                        className="hero-logo"
                        id="home-title"
                        role="img"
                      >
                        <img
                          alt=""
                          decoding="async"
                          loading="eager"
                          src="/assets/chiply-home-logo.webp"
                        />
                      </div>
                      <p className="profile-welcome">Welcome {username}!</p>
                      <div className="home-actions">
                        <button
                          className="primary-action home-action-card"
                          onClick={() => setScreen("poker")}
                          type="button"
                        >
                          <span className="home-action-content">
                            <img
                              alt=""
                              decoding="async"
                              loading="eager"
                              src="/assets/poker-cards-icon.webp"
                            />
                            <span>Poker Texas Holdem</span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {activeTab === "profile" && (
                <section className="profile-screen" aria-labelledby="profile-title">
                  <div className="section-heading">
                    <h1 id="profile-title">Profile</h1>
                  </div>

                  <form className="profile-panel">
                    <label className="profile-field">
                      <span>Username</span>
                      <input
                        aria-label="Username"
                        className="text-control"
                        maxLength={10}
                        minLength={3}
                        onChange={(event) =>
                          setUsername(event.currentTarget.value.slice(0, 10))
                        }
                        required
                        type="text"
                        value={username}
                      />
                    </label>

                    <fieldset className="avatar-field">
                      <div className="avatar-grid">
                        {avatarOptions.map((avatar, index) => (
                          <button
                            aria-label={avatar.alt}
                            aria-pressed={selectedAvatar === index}
                            className="avatar-choice"
                            key={avatar.src}
                            onClick={() => setSelectedAvatar(index)}
                            type="button"
                          >
                            <img
                              alt=""
                              decoding="async"
                              loading="lazy"
                              src={avatar.src}
                            />
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  </form>
                </section>
              )}

              {activeTab === "stats" && (
                <section className="stats-screen" aria-labelledby="stats-title">
                  <div className="section-heading">
                    <h1 id="stats-title">Stats</h1>
                    <p>Stats coming soon.</p>
                  </div>
                </section>
              )}

              <nav className="bottom-tabs" aria-label="Main navigation">
                <button
                  aria-current={activeTab === "home" ? "page" : undefined}
                  onClick={() => setActiveTab("home")}
                  type="button"
                >
                  <IonIcon icon={homeOutline} />
                  <span>Home</span>
                </button>
                <button
                  aria-current={activeTab === "profile" ? "page" : undefined}
                  onClick={() => setActiveTab("profile")}
                  type="button"
                >
                  <IonIcon icon={personCircleOutline} />
                  <span>Profile</span>
                </button>
                <button
                  aria-current={activeTab === "stats" ? "page" : undefined}
                  onClick={() => setActiveTab("stats")}
                  type="button"
                >
                  <IonIcon icon={barChartOutline} />
                  <span>Stats</span>
                </button>
              </nav>
            </>
          ) : screen === "poker" ? (
            <section className="poker-screen" aria-labelledby="poker-title">
              <nav className="top-bar" aria-label="Poker game mode">
                <button
                  aria-label="Back to home"
                  className="ghost-icon-button"
                  onClick={() => setScreen("main")}
                  type="button"
                >
                  <IonIcon icon={arrowBackOutline} />
                </button>
                <span className="nav-status" id="poker-title">Poker</span>
              </nav>

              <div className="poker-mode-hero">
                <h1>Poker Texas Holdem</h1>
                <img
                  alt=""
                  decoding="async"
                  loading="eager"
                  src="/assets/poker-mode-hero.webp"
                />
              </div>

              <div className="lobby-actions">
                <button
                  className="primary-action lobby-action-card"
                  onClick={() => openSetup("single")}
                  type="button"
                >
                  <IonIcon icon={phonePortraitOutline} />
                  <span>Single Device</span>
                </button>
                <button
                  className="primary-action lobby-action-card"
                  onClick={() => setScreen("lobby")}
                  type="button"
                >
                  <IonIcon icon={peopleOutline} />
                  <span>Lobby</span>
                </button>
              </div>
            </section>
          ) : screen === "lobby" ? (
            <section className="lobby-screen" aria-labelledby="lobby-title">
              <nav className="top-bar" aria-label="Lobby">
                <button
                  aria-label="Back to home"
                  className="ghost-icon-button"
                  onClick={() => setScreen("main")}
                  type="button"
                >
                  <IonIcon icon={arrowBackOutline} />
                </button>
                <span className="nav-status">Lobby</span>
              </nav>

              <div className="setup-heading">
                <h1 id="lobby-title">Lobby</h1>
                <p>Create a room or join one from another phone.</p>
              </div>

              <div className="lobby-actions">
                <button
                  className="primary-action lobby-action-card"
                  onClick={() => openSetup("lobby")}
                  type="button"
                >
                  <IonIcon icon={play} />
                  <span>Create table</span>
                </button>
                <button
                  className="primary-action lobby-action-card"
                  onClick={() => setScreen("join")}
                  type="button"
                >
                  <IonIcon icon={enterOutline} />
                  <span>Join table</span>
                </button>
              </div>
            </section>
          ) : screen === "join" ? (
            <section className="join-screen" aria-labelledby="join-title">
              <nav className="top-bar" aria-label="Join table">
                <button
                  aria-label="Back to lobby"
                  className="ghost-icon-button"
                  onClick={() => setScreen("lobby")}
                  type="button"
                >
                  <IonIcon icon={arrowBackOutline} />
                </button>
                <span className="nav-status">Join table</span>
              </nav>

              <div className="setup-heading">
                <h1 id="join-title">Join table</h1>
                <p>Enter the room code from the host phone.</p>
              </div>

              <form className="join-panel">
                <label className="profile-field">
                  <span>Room code</span>
                  <input
                    aria-label="Room code"
                    className="text-control room-code-input"
                    maxLength={8}
                    onChange={(event) =>
                      setJoinCode(event.currentTarget.value.toUpperCase())
                    }
                    placeholder="CHIP-482"
                    type="text"
                    value={joinCode}
                  />
                </label>
                <button className="primary-action native-action full-width" type="button">
                  Join table
                </button>
              </form>
            </section>
          ) : screen === "players" ? (
            <section className="players-screen" aria-labelledby="players-title">
              <nav className="top-bar" aria-label="Player names">
                <button
                  aria-label="Back to setup"
                  className="ghost-icon-button"
                  onClick={() => setScreen("setup")}
                  type="button"
                >
                  <IonIcon icon={arrowBackOutline} />
                </button>
                <span className="nav-status">Players</span>
              </nav>

              <div className="setup-heading">
                <h1 id="players-title">Player names</h1>
                <p>Pass the phone around and enter every player name.</p>
              </div>

              <form className="players-panel">
                {playerNames.map((name, index) => (
                  <label className="profile-field" key={index}>
                    <input
                      aria-label={`Player ${index + 1} name`}
                      className="text-control"
                      maxLength={10}
                      minLength={1}
                      onChange={(event) => {
                        const nextName = event.currentTarget.value.slice(0, 10);
                        setPlayerNames((currentNames) =>
                          currentNames.map((currentName, currentIndex) =>
                            currentIndex === index
                              ? nextName
                              : currentName
                          )
                        );
                      }}
                      type="text"
                      value={name}
                    />
                  </label>
                ))}
                <button
                  className="primary-action native-action full-width"
                  onClick={() => startGame()}
                  type="button"
                >
                  Start hand
                </button>
              </form>
            </section>
          ) : screen === "game" && game ? (
            <section className="game-screen" aria-labelledby="game-title">
              {finalWinner ? (
                <div className="winner-panel">
                  <IonIcon aria-hidden="true" icon={trophyOutline} />
                  <h2>The winner is {finalWinner.name}</h2>
                  <button
                    className="primary-action native-action full-width"
                    onClick={() => {
                      setGame(null);
                      setSelectedWinners([]);
                      setSidePotIndex(0);
                      setSidePotPlan([]);
                      setActiveTab("home");
                      setScreen("main");
                    }}
                    type="button"
                  >
                    Home
                  </button>
                </div>
              ) : (
                <>
              <nav className="top-bar" aria-label="Game table">
                <button
                  aria-label="Back to home"
                  className="ghost-icon-button"
                  onClick={() => setScreen("main")}
                  type="button"
                >
                  <IonIcon icon={arrowBackOutline} />
                </button>
                <span aria-hidden="true" />
                <button
                  aria-label="Change blind"
                  className="blind-icon-button"
                  onClick={openBlindSheet}
                  type="button"
                >
                  <img
                    alt=""
                    decoding="async"
                    loading="lazy"
                    src="/assets/blind-settings.webp"
                  />
                </button>
              </nav>

              <div className="table-player-row" aria-label="Players at table">
                {orderedTablePlayers.map(({ index, player, role }) => (
                  <div
                    className="table-player-chip"
                    data-active={game.activeIndex === index ? "true" : undefined}
                    data-busted={player.stack <= 0 ? "true" : undefined}
                    data-folded={player.folded ? "true" : undefined}
                    key={player.name}
                  >
                    {role && <em>{role}</em>}
                    <span>{player.name}</span>
                    <strong>{formatNumber(player.stack)}</strong>
                  </div>
                ))}
              </div>

              <div className="street-summary" data-street={game.street}>
                <div className="street-header">
                  <span id="game-title">{streetLabels[game.street]}</span>
                  <strong className="street-pot" aria-label="Current pot">
                    {formatNumber(game.pot)}
                  </strong>
                  <div
                    aria-label={`${getCommunityCardCount(game.street)} of 5 community cards`}
                    className="community-card-meter"
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <span
                        aria-hidden="true"
                        className="community-card-pill"
                        data-visible={index < getCommunityCardCount(game.street) ? "true" : undefined}
                        key={index}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {game.street !== "showdown" && (
                <div className="game-status" data-street={game.street}>
                  <div className="hand-history" aria-label="Hand history">
                    {game.history.map((entry, index) => (
                      <p key={`${entry}-${index}`}>{renderHistoryEntry(entry)}</p>
                    ))}
                  </div>
                </div>
              )}

              {game.street === "showdown" ? (
                <div className="showdown-panel">
                  <h2>Who won?</h2>
                  {currentSidePot && (
                    <p className="side-pot-label">
                      {currentSidePot.label} - {formatNumber(currentSidePot.amount)}
                    </p>
                  )}
                  <div className="winner-grid">
                    {winnerCandidates.map(({ index, player }) => (
                      <button
                        aria-pressed={selectedWinners.includes(index)}
                        className="winner-choice"
                        key={player.name}
                        onClick={() =>
                          setSelectedWinners((currentWinners) =>
                            currentWinners.includes(index)
                              ? currentWinners.filter((winnerIndex) => winnerIndex !== index)
                              : [...currentWinners, index]
                          )
                        }
                        type="button"
                      >
                        <span>{player.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="game-actions">
                    <button
                      className="primary-action native-action"
                      disabled={selectedWinners.length === 0}
                      onClick={() => awardPot(selectedWinners)}
                      type="button"
                    >
                      Award selected
                    </button>
                    <button
                      className="secondary-action"
                      onClick={() => awardPot(winnerCandidates.map(({ index }) => index))}
                      type="button"
                    >
                      Split eligible
                    </button>
                  </div>
                </div>
              ) : game.street === "complete" ? (
                <div className="showdown-panel">
                  <h2>Hand complete</h2>
                  <p>{game.message}</p>
                  <button
                    className="primary-action native-action full-width"
                    onClick={startNextHand}
                    type="button"
                  >
                    Next hand
                  </button>
                </div>
              ) : (
                <div className="turn-panel">
                  <h2>{activePlayer?.name}</h2>
                  <label className="profile-field bet-field">
                    <span>{formatNumber(betTarget)}</span>
                    <RangeStepper
                      ariaLabel={game.currentBet === 0 ? "Bet amount" : "Raise to"}
                      max={Math.max(
                        game.currentBet === 0 ? smallBlind : game.currentBet + smallBlind,
                        (activePlayer?.stack ?? 0) + (activePlayer?.committed ?? 0)
                      )}
                      min={game.currentBet === 0 ? smallBlind : game.currentBet + smallBlind}
                      onChange={setBetTarget}
                      value={betTarget}
                    />
                  </label>
                  <div className="game-actions">
                    <button className="secondary-action" onClick={foldActivePlayer} type="button">
                      Fold
                    </button>
                    <button className="secondary-action" onClick={callOrCheck} type="button">
                      {callAmount > 0 ? "Call" : "Check"}
                    </button>
                    <button className="primary-action native-action" onClick={betOrRaise} type="button">
                      {game.currentBet === 0 ? "Bet" : "Raise"}
                    </button>
                  </div>
                </div>
              )}
                </>
              )}
              {isBlindSheetOpen && (
                <div
                  aria-modal="true"
                  className="modal-backdrop"
                  role="dialog"
                >
                  <div className="blind-sheet">
                    <button
                      aria-label="Close blind settings"
                      className="ghost-icon-button sheet-close-button"
                      onClick={() => setIsBlindSheetOpen(false)}
                      type="button"
                    >
                      <IonIcon icon={closeOutline} />
                    </button>
                    <div className="sheet-chip-icon">
                      <img
                        alt=""
                        decoding="async"
                        loading="lazy"
                        src="/assets/blind-settings-in.webp"
                      />
                    </div>
                    <div className="sheet-heading">
                      <h2>Blind</h2>
                      <p>Change the small blind for the next hands.</p>
                    </div>
                    <label className="profile-field blind-sheet-field">
                      <span>Small blind</span>
                      <strong>{formatNumber(pendingSmallBlind)}</strong>
                      <RangeStepper
                        ariaLabel="Change small blind"
                        max={maxSmallBlind}
                        min={1}
                        onChange={setPendingSmallBlind}
                        value={pendingSmallBlind}
                      />
                    </label>
                    <button
                      className="primary-action native-action full-width"
                      onClick={confirmBlindChange}
                      type="button"
                    >
                      Save blind
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section className="setup-screen" aria-labelledby="setup-title">
              <nav className="top-bar" aria-label="Table setup">
                <button
                  className="ghost-icon-button"
                  type="button"
                  aria-label="Back to home"
                  onClick={goBackFromSetup}
                >
                  <IonIcon icon={arrowBackOutline} />
                </button>
                <span className="nav-status">
                  {tableMode === "lobby" ? "Room table" : "New table"}
                </span>
              </nav>

              {tableMode === "lobby" && (
                <div className="room-code-banner" aria-label="Room code">
                  <span>Room code</span>
                  <strong>{roomCode}</strong>
                </div>
              )}

              <div className="setup-heading">
                <h1 id="setup-title">Create table</h1>
                <p>
                  {tableMode === "lobby"
                    ? "Share the code so every player can join from their phone."
                    : "Set the basic rules for a private cash game."}
                </p>
              </div>

              <div className="setup-grid">
                <form className="setup-panel">
                  <div className="control-block">
                    <span className="control-topline">
                      <span>
                        <IonIcon icon={peopleOutline} />
                        Number of players
                      </span>
                      <strong>{players}</strong>
                    </span>
                    <RangeStepper
                      ariaLabel="Number of players"
                      max={9}
                      min={2}
                      onChange={setPlayers}
                      value={players}
                    />
                  </div>

                  <div className="control-block">
                    <span className="control-topline">
                      <span>
                        <IonIcon icon={cashOutline} />
                        {stackUnit === "chips" ? "Chips per player" : "Dollars per player"}
                      </span>
                      <strong>
                        {stackUnit === "dollars" ? "$" : ""}
                        {formatNumber(chips)}
                      </strong>
                    </span>
                    <div className="unit-toggle" aria-label="Stack unit">
                      <button
                        aria-pressed={stackUnit === "chips"}
                        onClick={() => changeStackUnit("chips")}
                        type="button"
                      >
                        Chips
                      </button>
                      <button
                        aria-pressed={stackUnit === "dollars"}
                        onClick={() => changeStackUnit("dollars")}
                        type="button"
                      >
                        Dollars
                      </button>
                    </div>
                    <RangeStepper
                      ariaLabel={
                        stackUnit === "chips" ? "Chips per player" : "Dollars per player"
                      }
                      max={stackUnit === "chips" ? 5000 : 1000}
                      min={stackUnit === "chips" ? 1000 : 10}
                      onChange={setChips}
                      value={chips}
                    />
                  </div>

                  <div className="blind-row">
                    <label className="control-block compact">
                      <span className="control-topline">
                        <span>Small blind</span>
                      </span>
                      <input
                        aria-label="Small blind"
                        className="number-control"
                        max={maxSmallBlind}
                        min={1}
                        onChange={(event) =>
                          setSmallBlind(
                            Math.min(
                              maxSmallBlind,
                              Math.max(1, Number(event.currentTarget.value))
                            )
                          )
                        }
                        step={5}
                        type="number"
                        value={smallBlind}
                      />
                    </label>
                  </div>
                </form>

                <aside className="summary-panel" aria-label="Table summary">
                  <dl>
                    <div>
                      <dt>Seats</dt>
                      <dd>{players} players</dd>
                    </div>
                    <div>
                      <dt>{stackUnit === "chips" ? "Stack" : "Buy-in"}</dt>
                      <dd>
                        {stackUnit === "dollars" ? "$" : ""}
                        {formatNumber(chips)} {stackUnit === "chips" ? "chips" : ""}
                      </dd>
                    </div>
                    <div>
                      <dt>Blind</dt>
                      <dd>
                        Blind {smallBlind} / {bigBlind}
                      </dd>
                    </div>
                    <div>
                      <dt>{stackUnit === "chips" ? "Total chips" : "Total dollars"}</dt>
                      <dd>
                        {stackUnit === "dollars" ? "$" : ""}
                        {formatNumber(totalChips)}
                      </dd>
                    </div>
                  </dl>

                  <button
                    className="primary-action native-action full-width"
                    onClick={handleCreateTable}
                    type="button"
                  >
                    Create table
                  </button>
                </aside>
              </div>
            </section>
          )}
        </main>
      </IonContent>
    </IonPage>
  );
}

export default App;
