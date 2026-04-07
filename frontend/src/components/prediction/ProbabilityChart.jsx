import React from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export function ProbabilityChart({ yesPrice, noPrice }) {
  const yes = parseFloat(yesPrice);
  const no = parseFloat(noPrice);

  const data = {
    labels: ['Probability'],
    datasets: [
      {
        label: 'YES',
        data: [yes],
        backgroundColor: 'rgba(34, 197, 94, 0.8)', // green-500
        borderColor: 'rgb(34, 197, 94)',
        borderWidth: 1,
        barPercentage: 0.5,
        categoryPercentage: 0.8,
        stack: 'stack0',
      },
      {
        label: 'NO',
        data: [no],
        backgroundColor: 'rgba(239, 68, 68, 0.8)', // red-500
        borderColor: 'rgb(239, 68, 68)',
        borderWidth: 1,
        barPercentage: 0.5,
        categoryPercentage: 0.8,
        stack: 'stack0',
      },
    ],
  };

  const options = {
    indexAxis: 'y', // horizontal bar
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      title: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => {
            const label = context.dataset.label || '';
            const value = context.raw || 0;
            const percentage = (value * 100).toFixed(1);
            return `${label}: ${percentage}%`;
          },
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        max: 1,
        ticks: {
          callback: (value) => `${(value * 100).toFixed(0)}%`,
        },
      },
      y: {
        stacked: true,
        display: false, // hide y-axis labels since we only have one category
      },
    },
  };

  return (
    <div className="h-20 w-full">
      <Bar data={data} options={options} />
    </div>
  );
}