import { IonApp } from "@ionic/react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

async function openPokerMode(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /poker texas holdem/i }));
}

describe("Poker locale setup flow", () => {
  it("opens the table creation screen and updates setup controls", async () => {
    const user = userEvent.setup();

    render(
      <IonApp>
        <App />
      </IonApp>
    );

    expect(screen.getByRole("img", { name: /chiply/i })).toBeInTheDocument();

    await openPokerMode(user);
    await user.click(screen.getByRole("button", { name: /single device/i }));

    expect(
      screen.getByRole("heading", { name: /create table/i })
    ).toBeInTheDocument();

    const playersSlider = screen.getByRole("slider", { name: /^number of players$/i });
    fireEvent.change(playersSlider, { target: { value: "8" } });
    const increasePlayers = screen.getByRole("button", {
      name: /increase number of players/i
    });
    fireEvent.pointerDown(increasePlayers);
    fireEvent.pointerUp(increasePlayers);

    const chipsInput = screen.getByRole("slider", { name: /^chips per player$/i });
    fireEvent.change(chipsInput, { target: { value: "2500" } });

    const smallBlindInput = screen.getByLabelText(/small blind/i);
    fireEvent.change(smallBlindInput, { target: { value: "25" } });

    expect(screen.getByText(/9 players/i)).toBeInTheDocument();

    vi.useFakeTimers();
    const decreasePlayers = screen.getByRole("button", {
      name: /decrease number of players/i
    });
    fireEvent.pointerDown(decreasePlayers);
    act(() => {
      vi.advanceTimersByTime(1300);
    });
    fireEvent.pointerUp(decreasePlayers);
    vi.useRealTimers();

    expect(screen.getByText(/2 players/i)).toBeInTheDocument();
    expect(screen.getByText(/2.500 chips/i)).toBeInTheDocument();
    expect(screen.getByText(/blind 25 \/ 50/i)).toBeInTheDocument();
  });

  it("opens lobby create and join flows", async () => {
    const user = userEvent.setup();

    render(
      <IonApp>
        <App />
      </IonApp>
    );

    await openPokerMode(user);
    await user.click(screen.getByRole("button", { name: /^lobby$/i }));

    expect(screen.getByRole("heading", { name: /lobby/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /join table/i }));

    expect(
      screen.getByRole("heading", { name: /join table/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /back to lobby/i }));
    await user.click(screen.getByRole("button", { name: /create table/i }));

    expect(screen.getByLabelText(/room code/i)).toBeInTheDocument();
    expect(
      screen.getByText(/share the code so every player can join/i)
    ).toBeInTheDocument();
  });

  it("asks player names before starting a single-device hand", async () => {
    const user = userEvent.setup();

    render(
      <IonApp>
        <App />
      </IonApp>
    );

    await openPokerMode(user);
    await user.click(screen.getByRole("button", { name: /single device/i }));
    await user.click(screen.getByRole("button", { name: /create table/i }));

    expect(
      screen.getByRole("heading", { name: /player names/i })
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/player 1 name/i));
    await user.type(screen.getByLabelText(/player 1 name/i), "Alex");
    await user.click(screen.getByRole("button", { name: /start hand/i }));

    expect(screen.getByLabelText(/current pot/i)).toHaveTextContent("30");
    expect(screen.getByText(/preflop/i)).toBeInTheDocument();
    expect(screen.getAllByText(/sb/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/bb/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/alex/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /change blind/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^blind$/i })).toBeInTheDocument();

    fireEvent.change(screen.getByRole("slider", { name: /^change small blind$/i }), {
      target: { value: "25" }
    });
    await user.click(screen.getByRole("button", { name: /save blind/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("plays a heads-up hand to showdown and starts the next hand after awarding the pot", async () => {
    const user = userEvent.setup();

    render(
      <IonApp>
        <App />
      </IonApp>
    );

    await openPokerMode(user);
    await user.click(screen.getByRole("button", { name: /single device/i }));
    fireEvent.change(screen.getByRole("slider", { name: /^number of players$/i }), {
      target: { value: "2" }
    });
    await user.click(screen.getByRole("button", { name: /create table/i }));
    await user.click(screen.getByRole("button", { name: /start hand/i }));

    await user.click(screen.getByRole("button", { name: /call/i }));
    await user.click(screen.getByRole("button", { name: /check/i }));

    expect(screen.getAllByText(/flop/i).length).toBeGreaterThan(0);

    for (let streetAction = 0; streetAction < 6; streetAction += 1) {
      await user.click(screen.getByRole("button", { name: /check/i }));
    }

    expect(screen.getByRole("heading", { name: /who won/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Player 1" }));
    await user.click(screen.getByRole("button", { name: /award selected/i }));

    expect(screen.queryByRole("heading", { name: /who won/i })).not.toBeInTheDocument();
    expect(screen.getByText(/preflop/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/current pot/i)).toHaveTextContent("30");
  });

  it("shows a final winner screen when only one player has chips left", async () => {
    const user = userEvent.setup();

    render(
      <IonApp>
        <App />
      </IonApp>
    );

    await openPokerMode(user);
    await user.click(screen.getByRole("button", { name: /single device/i }));
    fireEvent.change(screen.getByRole("slider", { name: /^number of players$/i }), {
      target: { value: "2" }
    });
    await user.click(screen.getByRole("button", { name: /dollars/i }));
    await user.click(screen.getByRole("button", { name: /create table/i }));
    await user.click(screen.getByRole("button", { name: /start hand/i }));

    await user.click(screen.getByRole("button", { name: /call/i }));

    expect(screen.getByRole("heading", { name: /who won/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Player 1" }));
    await user.click(screen.getByRole("button", { name: /award selected/i }));

    expect(
      screen.getByRole("heading", { name: /the winner is player 1/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^home$/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/players at table/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/current pot/i)).not.toBeInTheDocument();
  });
});
