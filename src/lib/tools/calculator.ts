const OPERATORS = new Set(["+", "-", "*", "/", "^"]);

export function calculateExpression(expression: string): number {
  if (!/^[\d\s+\-*/^().]+$/.test(expression)) {
    throw new Error("Only arithmetic expressions are allowed");
  }

  const tokens = tokenize(expression);
  const output: string[] = [];
  const operators: string[] = [];

  for (const token of tokens) {
    if (isNumber(token)) {
      output.push(token);
      continue;
    }

    if (OPERATORS.has(token)) {
      while (
        operators.length > 0 &&
        OPERATORS.has(operators[operators.length - 1]) &&
        precedence(operators[operators.length - 1]) >= precedence(token)
      ) {
        output.push(operators.pop()!);
      }
      operators.push(token);
      continue;
    }

    if (token === "(") {
      operators.push(token);
      continue;
    }

    if (token === ")") {
      while (operators.length > 0 && operators[operators.length - 1] !== "(") {
        output.push(operators.pop()!);
      }
      if (operators.pop() !== "(") {
        throw new Error("Invalid arithmetic expression");
      }
      continue;
    }
  }

  while (operators.length > 0) {
    const operator = operators.pop()!;
    if (operator === "(") {
      throw new Error("Invalid arithmetic expression");
    }
    output.push(operator);
  }

  const stack: number[] = [];
  for (const token of output) {
    if (isNumber(token)) {
      stack.push(Number(token));
      continue;
    }

    const right = stack.pop();
    const left = stack.pop();
    if (left == null || right == null) {
      throw new Error("Invalid arithmetic expression");
    }
    stack.push(applyOperator(left, right, token));
  }

  if (stack.length !== 1 || !Number.isFinite(stack[0])) {
    throw new Error("Invalid arithmetic expression");
  }

  return stack[0];
}

function tokenize(expression: string) {
  return expression.match(/\d+(?:\.\d+)?|[+\-*/^()]/g) ?? [];
}

function isNumber(token: string) {
  return /^\d+(?:\.\d+)?$/.test(token);
}

function precedence(operator: string) {
  if (operator === "^") return 3;
  if (operator === "*" || operator === "/") return 2;
  return 1;
}

function applyOperator(left: number, right: number, operator: string) {
  switch (operator) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "*":
      return left * right;
    case "/":
      if (right === 0) throw new Error("Division by zero");
      return left / right;
    case "^":
      return left ** right;
    default:
      throw new Error("Invalid arithmetic expression");
  }
}
