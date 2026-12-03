import { useEffect, useRef, useState } from "react";
import { applyMove, isSolved, cells, type Car, type Move } from "@/engine/game";
import { soundEngine } from "@/audio/soundEngine";

export function movementRange(cars: Car[], car: Car, plan = false) {
  const position = car.dir === "h" ? car.col : car.row;
  if (plan) return { back: position, fwd: 6 - position - car.len };
  let back = 0,
    fwd = 0;
  while (
    back < position &&
    !applyMove(cars, car.id, car.dir === "h" ? "left" : "up", back + 1).error
  )
    back++;
  while (
    fwd < 6 - position - car.len &&
    !applyMove(cars, car.id, car.dir === "h" ? "right" : "down", fwd + 1).error
  )
    fwd++;
  return { back, fwd };
}
export function dragMoveIntent(cars: Car[], car: Car, rawPixels: number, pitch: number) {
  if (pitch <= 0) {
    return { direction: car.dir === "h" ? "right" as Move : "down" as Move, clampedPixels: 0, clampedSteps: 0, intendedSteps: 0, blocker: undefined };
  }
  const range = movementRange(cars, car);
  const clampedPixels = Math.max(-range.back * pitch, Math.min(range.fwd * pitch, rawPixels));
  const clampedSteps = Math.round(clampedPixels / pitch);
  const intendedSteps = Math.max(1, Math.abs(Math.ceil(rawPixels / pitch)));
  const direction: Move = car.dir === "h"
    ? (rawPixels > 0 ? "right" : "left")
    : (rawPixels > 0 ? "down" : "up");
  const crossedLimit = intendedSteps > Math.abs(clampedSteps);
  const blocker = crossedLimit ? blockerOf(cars, car, direction, intendedSteps) : undefined;
  return { direction, clampedPixels, clampedSteps, intendedSteps, blocker };
}

export function blockerOf(cars: Car[], car: Car, move: Move, steps: number) {
  if ((car.dir === "h") !== (move === "left" || move === "right")) return undefined;
  const d = move === "right" || move === "down" ? 1 : -1;
  for (let s = 0; s < steps; s++) {
    const front = (d > 0 ? car.len : -1) + s * d;
    const row = car.dir === "h" ? car.row : car.row + front;
    const col = car.dir === "h" ? car.col + front : car.col;
    if (row < 0 || row > 5 || col < 0 || col > 5) return undefined;
    const hit = cars.find(
      (other) => other.id !== car.id && cells(other).some(([r, c]) => r === row && c === col),
    );
    if (hit) return hit.id;
  }
  return undefined;
}

/** Shared synchronous, network-free board state. Mode hooks own completion policies. */
export function useGameEngine(initialCars: Car[] = []) {
  const [cars, updateCars] = useState(initialCars);
  const current = useRef(cars);
  const [moves, setMoves] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [wonAt, setWonAt] = useState<number | null>(null);
  const setCars: typeof updateCars = (value) => {
    current.current = typeof value === "function" ? value(current.current) : value;
    updateCars(current.current);
  };
  const commitMove = (id: string, move: Move, steps: number) => {
    const result = applyMove(current.current, id, move, steps);
    if (result.error) {
      soundEngine.playCollision();
    } else {
      const previousCar = current.current.find((car) => car.id === id);
      const nextCar = result.cars.find((car) => car.id === id);
      const moved =
        previousCar && nextCar && (previousCar.row !== nextCar.row || previousCar.col !== nextCar.col);
      if (moved) {
        if (isSolved(result.cars)) soundEngine.playWin();
        else soundEngine.playCarReleased();
      }
      setCars(result.cars);
      setMoves((count) => count + 1);
    }
    return result;
  };
  useEffect(() => {
    if (startedAt === null || wonAt !== null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [startedAt, wonAt]);
  useEffect(() => {
    soundEngine.setVictoryActive(wonAt !== null);
    return () => soundEngine.setVictoryActive(false);
  }, [wonAt]);
  return {
    cars,
    currentCars: current,
    setCars,
    moves,
    setMoves,
    startedAt,
    setStartedAt,
    now,
    setNow,
    wonAt,
    setWonAt,
    commitMove,
    solved: isSolved(cars),
  };
}
