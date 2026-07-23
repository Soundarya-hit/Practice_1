import { useState } from "react";
import "./App.css";

function App() {
  const [count, setCount] = useState(0);

  const increment = () => {
    setCount((prev) => prev + 1);
  };

  const decrement = () => {
    if (count > 0) {
      setCount((prev) => prev - 1);
    }
  };

  const reset = () => {
    setCount(0);
  };

  return (
    <div className="container">
      <div className="card">
        <h1>React Counter App</h1>

        <h2>{count}</h2>

        <div className="buttons">
          <button className="increment" onClick={increment}>
            +
          </button>

          <button className="decrement" onClick={decrement}>
            -
          </button>

          <button className="reset" onClick={reset}>
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;