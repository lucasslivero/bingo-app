import { ChevronDown, ChevronUp } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BingoBoard } from "./components/BingoBoard";
import BingoCage from "./components/BingoCage";
import { Header } from "./components/Header";
import { ResetButton } from "./components/ResetButton";
import { Button } from "./components/ui/Button";
import { Input } from "./components/ui/Input";
import { MAX_NUMBER } from "./lib/constants";

function App() {
  const [maxNumber, setMaxNumber] = useState(75);
  const [spinning, setSpinning] = useState(false);
  const [currentDrawn, setCurrentDraw] = useState(-1);
  const [latestNumbers, setLatestNumbers] = useState<number[]>([]);
  const [drawnNumbers, setDrawnNumbers] = useState<Set<number>>(new Set());
  const spinningRef = useRef(false);

  useEffect(() => {
    spinningRef.current = spinning;
  }, [spinning]);

  function resetGame() {
    setLatestNumbers([]);
    setSpinning(false);
    spinningRef.current = false;
    setDrawnNumbers(new Set());
  }

  const drawNumber = useCallback(() => {
    if (spinningRef.current) return;
    if (drawnNumbers.size === maxNumber) {
      toast.warning("Todos os números já foram sorteados!");
      return;
    }
    setSpinning(true);
    spinningRef.current = true;
    let n: number;
    do {
      n = Math.floor(Math.random() * maxNumber) + 1;
    } while (drawnNumbers.has(n));
    setCurrentDraw(n);
  }, [drawnNumbers, maxNumber]);

  const updateDrawnList = useCallback((num: number) => {
    setDrawnNumbers((prev) => {
      const newSet = new Set(prev);
      newSet.add(num);
      return newSet;
    });
    setLatestNumbers((prev) => {
      const prevClone = [...prev];
      if (prevClone.length === 5) {
        prevClone.shift();
      }
      prevClone.push(num);
      return prevClone;
    });
  }, []);

  function handleMaxNumber(value: number) {
    if (Number.isInteger(value) && value > 0 && value <= MAX_NUMBER) {
      setMaxNumber(value);
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Enter" || event.repeat) return;
      // Let focused controls (inputs, buttons, dialogs) handle Enter themselves.
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, button, a, [role='dialog'], [role='alertdialog'], [contenteditable='true']",
        )
      ) {
        return;
      }
      drawNumber();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawNumber]);

  return (
    <main className="min-h-screen flex flex-col">
      <Header />
      <div className="flex flex-col lg:flex-row flex-1 items-center justify-around gap-8 p-4 h-full w-full">
        <div className="flex flex-col mt-4 text-lg text-center bg-white rounded-lg p-4 shadow-md">
          <strong className="text-blue-700">Últimos números sorteados:</strong>
          <span className="text-2xl font-bold text-gray-800 mt-2">
            {latestNumbers.length > 0 ? latestNumbers.join(", ") : "-"}
          </span>
        </div>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col font-bold text-blue-700">
            <div className="flex flex-col lg:flex-row text-4xl gap-1 items-center">
              <h1 className="">Roleta de Bingo</h1>
              <div className="flex gap-1">
                <span>1-</span>
                <div className="relative">
                  <Input
                    className="no-native-spinner w-20 h-11 p-1 pr-7 text-4xl! text-center"
                    type="number"
                    placeholder="number"
                    disabled={drawnNumbers.size > 0}
                    min={1}
                    max={MAX_NUMBER}
                    value={maxNumber}
                    onChange={(e) => handleMaxNumber(+e.target.value)}
                  />
                  {/* Mouse/touch only: the keyboard already steps the input with the arrow keys. */}
                  <div className="absolute inset-y-px right-px flex w-6 flex-col">
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Aumentar número máximo"
                      className="flex flex-1 items-center justify-center disabled:opacity-50"
                      disabled={drawnNumbers.size > 0 || maxNumber >= MAX_NUMBER}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleMaxNumber(maxNumber + 1)}
                    >
                      <ChevronUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label="Diminuir número máximo"
                      className="flex flex-1 items-center justify-center disabled:opacity-50"
                      disabled={drawnNumbers.size > 0 || maxNumber <= 1}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleMaxNumber(maxNumber - 1)}
                    >
                      <ChevronDown className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <span className="text-muted-foreground text-center">
              Números sorteados ({drawnNumbers.size}/{maxNumber}){" "}
              {Math.round((drawnNumbers.size / maxNumber) * 100)}%:
            </span>
          </div>
          <BingoCage
            spinning={spinning}
            setSpinning={setSpinning}
            number={currentDrawn}
            updateDrawnList={updateDrawnList}
          />

          <Button
            onClick={drawNumber}
            disabled={spinning}
            type="button"
            className={`px-6 py-3 rounded-lg text-white font-semibold text-lg shadow-lg transition-all ${
              spinning
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700 hover:scale-105"
            }`}
          >
            Sortear Número
          </Button>

          <ResetButton
            spinning={spinning}
            drawnNumbers={drawnNumbers}
            resetGame={resetGame}
          />
        </div>
        <BingoBoard maxNumber={maxNumber} drawnNumbers={drawnNumbers} />
      </div>
    </main>
  );
}

export default App;
