import { evalExpr, hasOperator } from '../utils/mathExpr';

/**
 * A text input that accepts arithmetic expressions (20.22+10.22, 100/3, etc.)
 * Shows a live "= $X.XX" hint when an operator is detected.
 */
export default function ExprInput({ value, onChange, placeholder, className, disabled }) {
  const isExpr = hasOperator(value);
  const evaluated = isExpr ? evalExpr(value) : null;
  const invalid = isExpr && value.trim() && evaluated === null;

  return (
    <div>
      <input
        type="text"
        inputMode="decimal"
        className={`${className}${invalid ? ' border-red-400 focus:ring-red-400' : ''}`}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
      />
      {isExpr && !invalid && evaluated !== null && (
        <p className="text-xs text-green-600 mt-0.5">= ${evaluated.toFixed(2)}</p>
      )}
      {invalid && (
        <p className="text-xs text-red-500 mt-0.5">Invalid expression</p>
      )}
    </div>
  );
}
