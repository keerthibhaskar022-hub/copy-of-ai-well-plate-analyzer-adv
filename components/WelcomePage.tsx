import React from 'react';

interface WelcomePageProps {
  onStart: () => void;
}

const Step: React.FC<{ number: number; title: string; children: React.ReactNode }> = ({ number, title, children }) => (
  <li className="flex">
    <span className="flex-shrink-0 flex items-center justify-center w-8 h-8 bg-blue-600 text-white rounded-full font-bold">
      {number}
    </span>
    <div className="ml-4">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-gray-600 dark:text-gray-400">{children}</p>
    </div>
  </li>
);

export const WelcomePage: React.FC<WelcomePageProps> = ({ onStart }) => {
  return (
    <div className="flex flex-col items-center text-center p-4 sm:p-8">
      <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white tracking-tight">
        Welcome to the IC50 Analyzer
      </h2>
      <p className="mt-4 max-w-2xl text-lg text-gray-500 dark:text-gray-400">
        This tool automates the analysis of 96-well plates to determine IC50 values from your images. Follow the steps below to get started.
      </p>

      <div className="mt-10 text-left max-w-3xl w-full">
        <ol className="space-y-8">
          <Step number={1} title="Upload Image">
            Upload a clear, top-down photograph of your 96-well plate. Ensure good lighting and minimal glare for the best results.
          </Step>

          <Step number={2} title="Calibrate the Grid">
            Precisely define the well locations using one of two methods:
            <ul className="list-disc list-inside mt-2 space-y-1 text-gray-600 dark:text-gray-400">
              <li><strong>Precision Mode (Default OFF):</strong> Click the centers of the top-left, top-right, and bottom-left wells of your grid. This is highly accurate and corrects for rotation or skew.</li>
              <li><strong>Drag Select Mode (Default ON):</strong> Drag a rectangle to quickly select the entire area containing your wells of interest.</li>
            </ul>
          </Step>

          <Step number={3} title="Define Controls">
            Click on a well representing 100% viability (e.g., negative control, no drug) and a well for 0% viability (e.g., positive control, max concentration).
          </Step>

          <Step number={4} title="Enter Concentrations">
            Input the drug concentration for each row you have analyzed. The app uses this data to plot the dose-response curve.
          </Step>

          <Step number={5} title="Analyze and Review">
            Click 'Analyze' to process the plate. You will see the calculated IC50 value, a dose-response curve, a heatmap of well viability, and a data table with detailed results.
          </Step>
        </ol>
      </div>

      <div className="mt-12">
        <button
          onClick={onStart}
          className="px-8 py-3 bg-blue-600 text-white font-semibold rounded-lg shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-transform transform hover:scale-105"
        >
          Get Started
        </button>
      </div>
    </div>
  );
};