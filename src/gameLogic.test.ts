import { describe, expect, it } from "vitest";
import {
  applyAwardSidePot,
  applyAwardPot,
  applyBetOrRaise,
  applyCallOrCheck,
  applyFold,
  buildSidePots,
  createHand,
  createNextHandFromState,
  getCallAmount,
  getCommunityCardCount,
  hasEnoughPlayersForNextHand,
  resolveNextState,
  type GameState
} from "./App";

const sixPlayers = ["Player 1", "Player 2", "Player 3", "Player 4", "Player 5", "Player 6"];

function chipTotal(state: GameState) {
  return state.players.reduce((total, player) => total + player.stack, state.pot);
}

function applyAndResolve(state: GameState, action: (currentState: GameState) => GameState) {
  return resolveNextState(action(state));
}

function playPassiveUntil(state: GameState, targetStreet: GameState["street"]) {
  let currentState = state;

  for (let step = 0; step < 80 && currentState.street !== targetStreet; step += 1) {
    if (currentState.activeIndex === null) break;
    currentState = applyAndResolve(currentState, applyCallOrCheck);
  }

  return currentState;
}

function expectCoreInvariants(state: GameState, totalChips: number) {
  expect(chipTotal(state)).toBe(totalChips);
  expect(state.pot).toBeGreaterThanOrEqual(0);
  expect(state.currentBet).toBeGreaterThanOrEqual(0);
  expect(
    state.players.every(
      (player) => player.stack >= 0 && player.committed >= 0 && player.invested >= 0
    )
  ).toBe(true);

  if (state.activeIndex !== null) {
    const activePlayer = state.players[state.activeIndex];
    expect(activePlayer.folded).toBe(false);
    expect(activePlayer.stack).toBeGreaterThanOrEqual(0);
  }
}

describe("Texas Hold'em game logic", () => {
  it("posts blinds and starts preflop from the correct player", () => {
    const state = createHand(sixPlayers, 1500, 10);

    expect(state.dealerIndex).toBe(0);
    expect(state.smallBlindIndex).toBe(1);
    expect(state.bigBlindIndex).toBe(2);
    expect(state.activeIndex).toBe(3);
    expect(state.pot).toBe(30);
    expect(state.currentBet).toBe(20);
    expect(state.players[1].stack).toBe(1490);
    expect(state.players[2].stack).toBe(1480);
    expect(state.history).toEqual(["Player 2 SB / Player 3 BB"]);
    expectCoreInvariants(state, 9000);
  });

  it("advances preflop to flop after every live player has matched the blind", () => {
    let state = createHand(sixPlayers, 1500, 10);

    state = playPassiveUntil(state, "flop");

    expect(state.street).toBe("flop");
    expect(state.activeIndex).toBe(1);
    expect(state.currentBet).toBe(0);
    expect(state.players.every((player) => player.committed === 0)).toBe(true);
    expect(state.pot).toBe(120);
    expect(state.history).toEqual(["Flop is on the table"]);
    expectCoreInvariants(state, 9000);
  });

  it("resets action after a raise and then advances once callers match it", () => {
    let state = createHand(["A", "B", "C"], 1500, 10);

    state = applyAndResolve(state, (currentState) => applyBetOrRaise(currentState, 40, 10));
    expect(state.currentBet).toBe(40);
    expect(state.pot).toBe(70);
    expect(state.activeIndex).toBe(1);

    state = applyAndResolve(state, applyCallOrCheck);
    expect(state.pot).toBe(100);
    expect(state.activeIndex).toBe(2);

    state = applyAndResolve(state, applyCallOrCheck);
    expect(state.street).toBe("flop");
    expect(state.pot).toBe(120);
    expect(state.currentBet).toBe(0);
    expectCoreInvariants(state, 4500);
  });

  it("checks through flop, turn, and river into showdown with the right board count", () => {
    let state = playPassiveUntil(createHand(["A", "B"], 1000, 10), "flop");
    expect(state.street).toBe("flop");
    expect(getCommunityCardCount(state.street)).toBe(3);

    state = playPassiveUntil(state, "turn");
    expect(state.street).toBe("turn");
    expect(getCommunityCardCount(state.street)).toBe(4);

    state = playPassiveUntil(state, "river");
    expect(state.street).toBe("river");
    expect(getCommunityCardCount(state.street)).toBe(5);

    state = playPassiveUntil(state, "showdown");
    expect(state.street).toBe("showdown");
    expect(state.activeIndex).toBeNull();
    expect(state.history).toEqual([]);
    expectCoreInvariants(state, 2000);
  });

  it("awards folded hands and rotates directly into the next hand", () => {
    let state = createHand(["A", "B", "C"], 1500, 10);

    state = applyAndResolve(state, applyFold);
    expect(state.street).toBe("preflop");
    expect(state.activeIndex).toBe(1);

    state = applyAndResolve(state, applyFold);
    expect(state.street).toBe("complete");
    expect(state.players[2].stack).toBe(1510);
    expect(state.pot).toBe(0);

    const nextHand = createNextHandFromState(state, 1500, 10);
    expect(nextHand.handNumber).toBe(2);
    expect(nextHand.dealerIndex).toBe(1);
    expect(nextHand.street).toBe("preflop");
    expect(nextHand.pot).toBe(30);
    expectCoreInvariants(nextHand, 4500);
  });

  it("splits showdown pots and carries the next hand stacks forward", () => {
    const showdownBase = playPassiveUntil(createHand(["A", "B"], 1000, 10), "showdown");
    const showdown = {
      ...showdownBase,
      players: showdownBase.players.map((player, index) =>
        index === 0 ? { ...player, stack: player.stack + 9 } : player
      ),
      pot: 31
    };
    const completed = applyAwardPot(showdown, [0, 1]);

    expect(completed.street).toBe("complete");
    expect(completed.pot).toBe(0);
    expect(completed.players[0].stack).toBe(1005);
    expect(completed.players[1].stack).toBe(995);

    const nextHand = createNextHandFromState(completed, 1000, 10);
    expect(nextHand.handNumber).toBe(2);
    expect(nextHand.players[0].stack).toBe(985);
    expect(nextHand.players[1].stack).toBe(985);
    expect(chipTotal(nextHand)).toBe(2000);
  });

  it("builds and awards side pots for multi-way all-ins", () => {
    const allInState: GameState = {
      activeIndex: null,
      acted: [true, true, true],
      bigBlindIndex: 2,
      currentBet: 0,
      dealerIndex: 0,
      handNumber: 1,
      history: [],
      message: "Select the winner or split the pot",
      players: [
        { committed: 0, folded: false, invested: 50, name: "Short", stack: 0 },
        { committed: 0, folded: false, invested: 100, name: "Middle", stack: 0 },
        { committed: 0, folded: false, invested: 100, name: "Big", stack: 0 }
      ],
      pot: 250,
      smallBlindIndex: 1,
      street: "showdown"
    };
    const sidePots = buildSidePots(allInState.players);

    expect(sidePots).toEqual([
      { amount: 150, eligibleIndexes: [0, 1, 2], label: "Main pot" },
      { amount: 100, eligibleIndexes: [1, 2], label: "Side pot 1" }
    ]);

    const afterMainPot = applyAwardSidePot(allInState, sidePots[0], [0]);
    expect(afterMainPot.players[0].stack).toBe(150);
    expect(afterMainPot.pot).toBe(100);

    const afterSidePot = applyAwardSidePot(afterMainPot, sidePots[1], [1]);
    expect(afterSidePot.players[1].stack).toBe(100);
    expect(afterSidePot.pot).toBe(0);
    expect(chipTotal(afterSidePot)).toBe(250);
  });

  it("auto-advances to showdown when every remaining player is all-in", () => {
    let state = createHand(["A", "B", "C"], 50, 10);

    state = applyAndResolve(state, (currentState) => applyBetOrRaise(currentState, 50, 10));
    state = applyAndResolve(state, applyCallOrCheck);
    state = applyAndResolve(state, applyCallOrCheck);

    expect(state.street).toBe("showdown");
    expect(state.activeIndex).toBeNull();
    expect(state.pot).toBe(150);
    expectCoreInvariants(state, 150);
  });

  it("auto-advances to showdown when only one live player can still bet", () => {
    const state: GameState = {
      activeIndex: 0,
      acted: [false, true, true],
      bigBlindIndex: 2,
      currentBet: 0,
      dealerIndex: 0,
      handNumber: 1,
      history: ["Flop is on the table"],
      message: "Flop is on the table",
      players: [
        { committed: 0, folded: false, invested: 50, name: "Deep", stack: 100 },
        { committed: 0, folded: false, invested: 50, name: "All-in 1", stack: 0 },
        { committed: 0, folded: false, invested: 50, name: "All-in 2", stack: 0 }
      ],
      pot: 150,
      smallBlindIndex: 1,
      street: "flop"
    };

    const resolved = resolveNextState(state);

    expect(resolved.street).toBe("showdown");
    expect(resolved.activeIndex).toBeNull();
    expect(resolved.pot).toBe(150);
    expectCoreInvariants(resolved, 250);
  });

  it("skips busted players when rotating blinds for the next hand", () => {
    const completed: GameState = {
      activeIndex: null,
      acted: [true, true, true],
      bigBlindIndex: 2,
      currentBet: 0,
      dealerIndex: 0,
      handNumber: 1,
      history: [],
      message: "Pot awarded",
      players: [
        { committed: 0, folded: false, invested: 0, name: "Busted", stack: 0 },
        { committed: 0, folded: false, invested: 0, name: "Left", stack: 1000 },
        { committed: 0, folded: false, invested: 0, name: "Right", stack: 1000 }
      ],
      pot: 0,
      smallBlindIndex: 1,
      street: "complete"
    };

    const nextHand = createNextHandFromState(completed, 1000, 10);

    expect(nextHand.street).toBe("preflop");
    expect(nextHand.players[0].folded).toBe(true);
    expect(nextHand.dealerIndex).toBe(1);
    expect(nextHand.smallBlindIndex).toBe(1);
    expect(nextHand.bigBlindIndex).toBe(2);
    expect(nextHand.activeIndex).toBe(1);
    expectCoreInvariants(nextHand, 2000);
  });

  it("starts the next hand history with the previous hand winner before blinds", () => {
    const completed = applyAwardPot(createHand(["Alice", "Bob"], 1500, 10), [0]);

    const nextHand = createNextHandFromState(completed, 1500, 10);

    expect(nextHand.history[0]).toBe("Alice wins the pot");
    expect(nextHand.history[1]).toMatch(/SB \/ .* BB/);
  });

  it("stops instead of forcing a new hand when only one player has chips", () => {
    const completed: GameState = {
      activeIndex: null,
      acted: [true, true],
      bigBlindIndex: 1,
      currentBet: 0,
      dealerIndex: 0,
      handNumber: 1,
      history: [],
      message: "Pot awarded",
      players: [
        { committed: 0, folded: false, invested: 0, name: "Winner", stack: 2000 },
        { committed: 0, folded: false, invested: 0, name: "Busted", stack: 0 }
      ],
      pot: 0,
      smallBlindIndex: 0,
      street: "complete"
    };

    expect(hasEnoughPlayersForNextHand(completed)).toBe(false);

    const nextHand = createNextHandFromState(completed, 1000, 10);
    expect(nextHand.street).toBe("complete");
    expect(nextHand.activeIndex).toBeNull();
    expect(nextHand.pot).toBe(0);
    expect(nextHand.message).toMatch(/last player with chips/i);
  });

  it("survives deterministic multi-hand simulations without corrupting chip totals or turns", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    let state = createHand(["A", "B", "C", "D"], 5000, 10);
    const totalChips = chipTotal(state);

    for (let step = 0; step < 240; step += 1) {
      expectCoreInvariants(state, totalChips);

      if (state.street === "showdown") {
        const winnerIndex = state.players.findIndex((player) => !player.folded);
        state = createNextHandFromState(applyAwardPot(state, [winnerIndex]), 5000, 10);
        continue;
      }

      if (state.street === "complete") {
        state = createNextHandFromState(state, 5000, 10);
        continue;
      }

      expect(state.activeIndex).not.toBeNull();
      const activePlayer = state.players[state.activeIndex ?? 0];
      const canRaise =
        activePlayer.stack + activePlayer.committed >=
        (state.currentBet === 0 ? 10 : state.currentBet + 10);
      const roll = random();

      if (getCallAmount(state) > 0 && roll < 0.16) {
        state = applyAndResolve(state, applyFold);
      } else if (canRaise && roll > 0.78) {
        const minimumRaise = state.currentBet === 0 ? 10 : state.currentBet + 10;
        const maxTarget = activePlayer.stack + activePlayer.committed;
        const target = Math.min(maxTarget, minimumRaise + 10 * Math.floor(random() * 5));
        state = applyAndResolve(state, (currentState) => applyBetOrRaise(currentState, target, 10));
      } else {
        state = applyAndResolve(state, applyCallOrCheck);
      }
    }

    expectCoreInvariants(state, totalChips);
  });

  it("survives low-stack all-in simulations through busts and game over", () => {
    let seed = 19;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    let state = createHand(["A", "B", "C", "D"], 80, 10);
    const totalChips = chipTotal(state);

    for (let step = 0; step < 220; step += 1) {
      expectCoreInvariants(state, totalChips);

      if (state.street === "showdown") {
        const sidePots = buildSidePots(state.players);
        const completed = sidePots.reduce(
          (currentState, sidePot) =>
            applyAwardSidePot(currentState, sidePot, [sidePot.eligibleIndexes[0]]),
          state
        );
        state = {
          ...completed,
          activeIndex: null,
          history: [],
          message: "Pot awarded",
          pot: 0,
          street: "complete"
        };
        continue;
      }

      if (state.street === "complete") {
        if (!hasEnoughPlayersForNextHand(state)) break;
        state = createNextHandFromState(state, 80, 10);
        continue;
      }

      expect(state.activeIndex).not.toBeNull();
      const activePlayer = state.players[state.activeIndex ?? 0];
      const roll = random();

      if (getCallAmount(state) > 0 && roll < 0.12) {
        state = applyAndResolve(state, applyFold);
      } else if (roll > 0.54) {
        const allInTarget = activePlayer.stack + activePlayer.committed;
        state = applyAndResolve(state, (currentState) =>
          applyBetOrRaise(currentState, allInTarget, 10)
        );
      } else {
        state = applyAndResolve(state, applyCallOrCheck);
      }
    }

    expectCoreInvariants(state, totalChips);
  });
});
