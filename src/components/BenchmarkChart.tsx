import type { BenchmarkPoint } from '../types';

interface BenchmarkChartProps {
  title: string;
  subtitle: string;
  points: BenchmarkPoint[];
}

const WIDTH = 680;
const HEIGHT = 270;
const PLOT = { left: 66, right: 24, top: 24, bottom: 48 };

function formatAxis(value: number): string {
  if (value === 0) return '0';
  if (value < 0.01) return value.toFixed(4);
  if (value < 1) return value.toFixed(3);
  return value.toFixed(2);
}

export function BenchmarkChart({ title, subtitle, points }: BenchmarkChartProps) {
  if (points.length === 0) return null;

  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
  const maxTime = Math.max(...points.flatMap((point) => [point.linearMs, point.binaryMs]), 0.001) * 1.18;
  const x = (index: number) => PLOT.left + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const y = (value: number) => PLOT.top + plotHeight - (value / maxTime) * plotHeight;
  const linearPath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(point.linearMs)}`).join(' ');
  const binaryPath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(point.binaryMs)}`).join(' ');

  return (
    <article className="chart-card">
      <div className="chart-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="chart-unit">ms / search</span>
      </div>
      <div className="chart-scroll">
        <svg className="benchmark-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${title}: grafik waktu Linear Search dan Binary Search terhadap ukuran data`}>
          {[0, 1, 2, 3, 4].map((tick) => {
            const value = (maxTime / 4) * tick;
            const tickY = y(value);
            return (
              <g key={tick}>
                <line x1={PLOT.left} x2={WIDTH - PLOT.right} y1={tickY} y2={tickY} className="chart-gridline" />
                <text x={PLOT.left - 12} y={tickY + 4} textAnchor="end" className="chart-axis-label">{formatAxis(value)}</text>
              </g>
            );
          })}
          {points.map((point, index) => (
            <g key={point.size}>
              <line x1={x(index)} x2={x(index)} y1={PLOT.top} y2={HEIGHT - PLOT.bottom} className="chart-x-guide" />
              <text x={x(index)} y={HEIGHT - 22} textAnchor="middle" className="chart-axis-label">{point.size.toLocaleString('id-ID')}</text>
            </g>
          ))}
          <path d={linearPath} className="chart-line chart-line-linear" />
          <path d={binaryPath} className="chart-line chart-line-binary" />
          {points.map((point, index) => (
            <g key={`points-${point.size}`}>
              <circle cx={x(index)} cy={y(point.linearMs)} r="4.5" className="chart-dot chart-dot-linear">
                <title>{`Linear · n=${point.size} · ${point.linearMs.toFixed(6)} ms`}</title>
              </circle>
              <circle cx={x(index)} cy={y(point.binaryMs)} r="4.5" className="chart-dot chart-dot-binary">
                <title>{`Binary · n=${point.size} · ${point.binaryMs.toFixed(6)} ms`}</title>
              </circle>
            </g>
          ))}
          <text x={PLOT.left + plotWidth / 2} y={HEIGHT - 3} textAnchor="middle" className="chart-axis-title">Ukuran data (n)</text>
        </svg>
      </div>
      <div className="chart-legend">
        <span><i className="legend-dot legend-linear" /> Linear Search</span>
        <span><i className="legend-dot legend-binary" /> Binary Search</span>
      </div>
    </article>
  );
}
