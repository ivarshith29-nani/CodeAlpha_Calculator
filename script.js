const display = document.getElementById("display");
const historyList = document.getElementById("historyList");
const angleIndicator = document.getElementById("angleIndicator");

let justCalculated = false;
let isDegree = true;
let isInverse = false;
let historyItems = [];

const BASIC_OPERATORS = ["+", "-", "*", "/"];

function toggleScientific() {
    const panel = document.getElementById("sciPanel");
    const btn = document.getElementById("sciToggle");
    const isHidden = panel.hidden;
    panel.hidden = !isHidden;
    btn.classList.toggle("active", isHidden);
    btn.setAttribute("aria-expanded", String(isHidden));
}

function toggleHistory() {
    const panel = document.getElementById("historyPanel");
    const btn = document.getElementById("histToggle");
    const isHidden = panel.hidden;
    panel.hidden = !isHidden;
    btn.classList.toggle("active", isHidden);
    btn.setAttribute("aria-expanded", String(isHidden));
}

function toggleAngleMode() {
    isDegree = !isDegree;
    const degBtn = document.getElementById("degBtn");
    degBtn.textContent = isDegree ? "DEG °" : "RAD";
    angleIndicator.textContent = isDegree ? "DEG" : "RAD";
}

function toggleInverse() {
    isInverse = !isInverse;
    const invBtn = document.getElementById("invBtn");
    invBtn.classList.toggle("active-mode", isInverse);

    document.getElementById("sinBtn").textContent = isInverse ? "sin⁻¹" : "sin";
    document.getElementById("cosBtn").textContent = isInverse ? "cos⁻¹" : "cos";
    document.getElementById("tanBtn").textContent = isInverse ? "tan⁻¹" : "tan";
    document.getElementById("lnBtn").textContent = isInverse ? "eˣ" : "ln";
    document.getElementById("logBtn").textContent = isInverse ? "10ˣ" : "log";
}

function appendFunc(name) {
    const map = {
        sin: isInverse ? "asin(" : "sin(",
        cos: isInverse ? "acos(" : "cos(",
        tan: isInverse ? "atan(" : "tan(",
        ln: isInverse ? "e^(" : "ln(",
        log: isInverse ? "10^(" : "log("
    };
    appendValue(map[name]);
}

function appendValue(value) {
    let current = display.value;

    if (current === "Error" || current === "True" || current === "False") {
        current = "";
    }

    if (justCalculated) {
        if (!BASIC_OPERATORS.includes(value) && value !== "%" && value !== "≠" && value !== "°") {
            current = "";
        }
        justCalculated = false;
    }

    if (current === "0" && !BASIC_OPERATORS.includes(value) && value !== "." && value !== "%" && value !== "≠" && value !== "°") {
        display.value = value;
        return;
    }

    const lastChar = current.slice(-1);

    // Replace consecutive basic operators
    if (BASIC_OPERATORS.includes(value) && BASIC_OPERATORS.includes(lastChar)) {
        display.value = current.slice(0, -1) + value;
        return;
    }

    // Prevent duplicate decimals in the same number segment
    if (value === ".") {
        const lastNum = current.split(/[+\-*/()≠]/).pop();
        if (lastNum.includes(".")) return;
        if (current === "" || BASIC_OPERATORS.includes(lastChar) || lastChar === "(") {
            display.value = current + "0.";
            return;
        }
    }

    display.value = current + value;
}

function clearDisplay() {
    display.value = "0";
    justCalculated = false;
}

function deleteNumber() {
    if (display.value === "Error" || display.value === "True" || display.value === "False" || justCalculated || display.value.length <= 1) {
        display.value = "0";
        justCalculated = false;
        return;
    }
    display.value = display.value.slice(0, -1);
}

// Helper math functions supporting DEG / RAD
function calcSin(x) {
    return isDegree ? Math.sin((x * Math.PI) / 180) : Math.sin(x);
}
function calcCos(x) {
    return isDegree ? Math.cos((x * Math.PI) / 180) : Math.cos(x);
}
function calcTan(x) {
    if (isDegree && Math.abs(x % 180) === 90) throw new Error("Undefined");
    return isDegree ? Math.tan((x * Math.PI) / 180) : Math.tan(x);
}
function calcAsin(x) {
    const res = Math.asin(x);
    return isDegree ? (res * 180) / Math.PI : res;
}
function calcAcos(x) {
    const res = Math.acos(x);
    return isDegree ? (res * 180) / Math.PI : res;
}
function calcAtan(x) {
    const res = Math.atan(x);
    return isDegree ? (res * 180) / Math.PI : res;
}

function buildExecutableExpression(raw) {
    let expr = raw;

    // Auto-close missing closing parentheses
    const openCount = (expr.match(/\(/g) || []).length;
    const closeCount = (expr.match(/\)/g) || []).length;
    if (openCount > closeCount) {
        expr += ")".repeat(openCount - closeCount);
    }

    // Handle implicit multiplication e.g. 2π, 2(3), ) (, 2√(9), 2sin(30)
    expr = expr
        .replace(/(\d|\)|π|e|°|%)(?=\(|π|e|√|asin|acos|atan|sin|cos|tan|ln|log)/g, "$1*")
        .replace(/(\)|π|e|°|%)(?=\d)/g, "$1*");

    // Convert symbols to valid JS math expressions
    expr = expr
        .replace(/π/g, "Math.PI")
        .replace(/\be\b/g, "Math.E")
        .replace(/√\(/g, "Math.sqrt(")
        .replace(/asin\(/g, "calcAsin(")
        .replace(/acos\(/g, "calcAcos(")
        .replace(/atan\(/g, "calcAtan(")
        .replace(/sin\(/g, "calcSin(")
        .replace(/cos\(/g, "calcCos(")
        .replace(/tan\(/g, "calcTan(")
        .replace(/ln\(/g, "Math.log(")
        .replace(/log\(/g, "Math.log10(")
        .replace(/\^/g, "**")
        .replace(/(\d+(?:\.\d+)?)%/g, "($1/100)")
        .replace(/(\d+(?:\.\d+)?)°/g, "($1*Math.PI/180)");

    return expr;
}

function calculate() {
    const rawExpr = display.value.trim();
    if (!rawExpr || rawExpr === "Error") return;

    try {
        // Support "≠" (not equal comparison, e.g., 5≠3 -> True)
        if (rawExpr.includes("≠")) {
            const parts = rawExpr.split("≠");
            if (parts.length !== 2 || !parts[0] || !parts[1]) {
                throw new Error("Invalid comparison");
            }
            const leftVal = evaluateMath(parts[0]);
            const rightVal = evaluateMath(parts[1]);
            const outcome = Math.abs(leftVal - rightVal) > 1e-10 ? "True" : "False";

            addHistory(rawExpr, outcome);
            display.value = outcome;
            justCalculated = true;
            return;
        }

        const result = evaluateMath(rawExpr);
        const cleanResult = String(Number(result.toPrecision(12)));

        addHistory(rawExpr, cleanResult);
        display.value = cleanResult;
        justCalculated = true;
    } catch {
        display.value = "Error";
        justCalculated = false;
    }
}

function evaluateMath(raw) {
    const jsExpr = buildExecutableExpression(raw);
    const evaluator = new Function(
        "calcSin", "calcCos", "calcTan", "calcAsin", "calcAcos", "calcAtan",
        `"use strict"; return (${jsExpr});`
    );
    const result = evaluator(calcSin, calcCos, calcTan, calcAsin, calcAcos, calcAtan);

    if (typeof result !== "number" || !Number.isFinite(result)) {
        throw new Error("Invalid calculation");
    }
    return result;
}

function addHistory(expression, result) {
    historyItems.unshift({ expression, result });
    if (historyItems.length > 20) historyItems.pop();
    renderHistory();
}

function renderHistory() {
    if (historyItems.length === 0) {
        historyList.innerHTML = `<li class="history-empty">No calculations yet</li>`;
        return;
    }

    historyList.innerHTML = historyItems
        .map(
            (item) => `
            <li class="history-item" onclick="useHistoryResult('${item.result}')">
                <span class="history-expr">${item.expression} =</span>
                <span class="history-res">${item.result}</span>
            </li>`
        )
        .join("");
}

function useHistoryResult(val) {
    if (val === "True" || val === "False") return;
    display.value = val;
    justCalculated = false;
}

function clearHistory() {
    historyItems = [];
    renderHistory();
}

// Keyboard support
document.addEventListener("keydown", (event) => {
    const key = event.key;
    if ((key >= "0" && key <= "9") || BASIC_OPERATORS.includes(key) || ["(", ")", ".", "%"].includes(key)) {
        event.preventDefault();
        appendValue(key);
    } else if (key === "Enter" || key === "=") {
        event.preventDefault();
        calculate();
    } else if (key === "Backspace") {
        event.preventDefault();
        deleteNumber();
    } else if (key === "Escape") {
        event.preventDefault();
        clearDisplay();
    }
});

const calculatorEl = document.querySelector(".calculator");
calculatorEl.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    calculatorEl.classList.remove("spin-once");
    // Trigger reflow so repeated right-clicks restart the spin smoothly
    void calculatorEl.offsetWidth;
    calculatorEl.classList.add("spin-once");
});

calculatorEl.addEventListener("animationend", (event) => {
    if (event.animationName === "turnAround3D") {
        calculatorEl.classList.remove("spin-once");
    }
});