import React, { useState, useRef, useEffect, useMemo } from 'react';
import type { Point, GridConfig } from '../types';

type Step = 
  | 'selectGridArea' 
  | 'confirmGrid' 
  | 'selectTopLeft' 
  | 'selectTopRight' 
  | 'selectBottomLeft' 
  | 'confirmGrid3pt' 
  | 'controlPositive' 
  | 'controlNegative' 
  | 'concentrations' 
  | 'done';

interface PlateAnalyzerProps {
  imageFile: File;
  onAnalysisComplete: (
    gridConfig: GridConfig,
    rowCount: number,
    colCount: number,
    controlNegative: Point, 
    controlPositive: Point,
    rowConcentrations: number[],
    concentrationUnits: string,
    imageDataUrl?: string
  ) => void;
  onCancel: () => void;
}

export const PlateAnalyzer: React.FC<PlateAnalyzerProps> = ({ imageFile, onAnalysisComplete, onCancel }) => {
  const [originalImageUrl, setOriginalImageUrl] = useState<string>('');
  const [croppedImageUrl, setCroppedImageUrl] = useState<string | null>(null);

  const [isDragSelectionEnabled, setIsDragSelectionEnabled] = useState(true);
  const [step, setStep] = useState<Step>('selectGridArea');

  const [isCroppingEnabled, setIsCroppingEnabled] = useState(false);
  const [isApplyingCrop, setIsApplyingCrop] = useState(false);
  const [cropRect, setCropRect] = useState<{ start: Point; end: Point } | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectionRect, setSelectionRect] = useState<{ start: Point; end: Point } | null>(null);
  
  const [topLeftPoint, setTopLeftPoint] = useState<Point | null>(null);
  const [topRightPoint, setTopRightPoint] = useState<Point | null>(null);
  const [bottomLeftPoint, setBottomLeftPoint] = useState<Point | null>(null);

  const [rowCount, setRowCount] = useState(8);
  const [colCount, setColCount] = useState(12);

  const [controlNegative, setControlNegative] = useState<Point | null>(null);
  const [controlPositive, setControlPositive] = useState<Point | null>(null);
  
  const [rowConcentrations, setRowConcentrations] = useState<string[]>([]);
  const [concentrationUnits, setConcentrationUnits] = useState('nM');

  const [crosshair, setCrosshair] = useState<Point | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [overlayStyle, setOverlayStyle] = useState<React.CSSProperties>({});

  const displayImageUrl = useMemo(() => croppedImageUrl || originalImageUrl, [croppedImageUrl, originalImageUrl]);

  useEffect(() => {
    if (imageFile) {
      const url = URL.createObjectURL(imageFile);
      setOriginalImageUrl(url);
      setCroppedImageUrl(null);
      setOverlayStyle({ visibility: 'hidden' });
      return () => URL.revokeObjectURL(url);
    }
  }, [imageFile]);

  useEffect(() => {
    const updateOverlayStyle = () => {
      if (imageRef.current && containerRef.current) {
        const img = imageRef.current;
        setOverlayStyle({
          position: 'absolute',
          top: img.offsetTop,
          left: img.offsetLeft,
          width: img.offsetWidth,
          height: img.offsetHeight,
        });
      }
    };
    
    const img = imageRef.current;
    if (img) {
      img.addEventListener('load', updateOverlayStyle);
      if (img.complete) {
        updateOverlayStyle();
      }
      
      const resizeObserver = new ResizeObserver(updateOverlayStyle);
      if (containerRef.current) {
        resizeObserver.observe(containerRef.current);
      }
      
      return () => {
        if (img) {
          img.removeEventListener('load', updateOverlayStyle);
        }
        resizeObserver.disconnect();
      };
    }
  }, [displayImageUrl]);

  useEffect(() => {
    setRowConcentrations(Array(rowCount).fill(''));
  }, [rowCount]);
  
  useEffect(() => {
    handleResetPoints();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragSelectionEnabled]);

  const handleResetPoints = () => {
    setSelectionRect(null);
    setTopLeftPoint(null);
    setTopRightPoint(null);
    setBottomLeftPoint(null);
    setControlNegative(null);
    setControlPositive(null);
    setStep(isDragSelectionEnabled ? 'selectGridArea' : 'selectTopLeft');
     if (!isDragSelectionEnabled) {
        setRowCount(8);
        setColCount(12);
    }
  };
  
  const handleResetCrop = () => {
      setCroppedImageUrl(null);
      setIsCroppingEnabled(false);
      setCropRect(null);
      handleResetPoints();
  }

  const getRelativeCoords = (e: React.MouseEvent<HTMLElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return { x, y };
  };

  const getAbsoluteCoords = (relativePoint: Point): Point => {
    if (!imageRef.current) return relativePoint;
    const { naturalWidth, offsetWidth, naturalHeight, offsetHeight } = imageRef.current;
    if (offsetWidth === 0 || offsetHeight === 0) return relativePoint;
    const scaleX = naturalWidth / offsetWidth;
    const scaleY = naturalHeight / offsetHeight;
    return {
      x: relativePoint.x * scaleX,
      y: relativePoint.y * scaleY,
    };
  };
  
  const handleConfirmCrop = async () => {
    if (!cropRect || !imageRef.current || !originalImageUrl) return;
    setIsApplyingCrop(true);

    const img = imageRef.current;
    const originalImage = new Image();
    originalImage.crossOrigin = "Anonymous";
    originalImage.src = originalImageUrl;

    originalImage.onload = () => {
        const { naturalWidth: originalNaturalWidth, naturalHeight: originalNaturalHeight } = originalImage;
        const { offsetWidth, offsetHeight } = img;
        const scaleX = originalNaturalWidth / offsetWidth;
        const scaleY = originalNaturalHeight / offsetHeight;
        
        const normCropRect = {
            x: Math.min(cropRect.start.x, cropRect.end.x) * scaleX,
            y: Math.min(cropRect.start.y, cropRect.end.y) * scaleY,
            width: Math.abs(cropRect.end.x - cropRect.start.x) * scaleX,
            height: Math.abs(cropRect.end.y - cropRect.start.y) * scaleY,
        };

        const canvas = document.createElement('canvas');
        canvas.width = normCropRect.width;
        canvas.height = normCropRect.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            setIsApplyingCrop(false);
            return;
        }

        ctx.drawImage(originalImage, normCropRect.x, normCropRect.y, normCropRect.width, normCropRect.height, 0, 0, normCropRect.width, normCropRect.height);
        
        const dataUrl = canvas.toDataURL(imageFile.type);
        setCroppedImageUrl(dataUrl);

        setIsCroppingEnabled(false);
        setCropRect(null);
        handleResetPoints();
        setIsApplyingCrop(false);
    };
    originalImage.onerror = () => {
        setIsApplyingCrop(false);
        alert('Failed to load original image for cropping.');
    }
  };


  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const point = getRelativeCoords(e);
    setIsDragging(true);
    if (isCroppingEnabled) {
        setCropRect({ start: point, end: point });
    } else if (isDragSelectionEnabled && step === 'selectGridArea') {
        setSelectionRect({ start: point, end: point });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const coords = getRelativeCoords(e);
    if (isDragging) {
        if (isCroppingEnabled && cropRect) {
            setCropRect({ ...cropRect, end: coords });
        } else if (isDragSelectionEnabled && selectionRect && step === 'selectGridArea') {
            setSelectionRect({ ...selectionRect, end: coords });
        }
    } else if (['controlPositive', 'controlNegative', 'selectTopLeft', 'selectTopRight', 'selectBottomLeft'].includes(step)) {
        setCrosshair(coords);
    } else {
        setCrosshair(null);
    }
  };

  const handleMouseUp = () => {
    if (isDragging && isDragSelectionEnabled) {
        if (step === 'selectGridArea' && !isCroppingEnabled && selectionRect) {
          const normalizedRect = {
            start: {
              x: Math.min(selectionRect.start.x, selectionRect.end.x),
              y: Math.min(selectionRect.start.y, selectionRect.end.y),
            },
            end: {
              x: Math.max(selectionRect.start.x, selectionRect.end.x),
              y: Math.max(selectionRect.start.y, selectionRect.end.y),
            }
          };
          if (normalizedRect.end.x - normalizedRect.start.x > 10 && normalizedRect.end.y - normalizedRect.start.y > 10) {
            setSelectionRect(normalizedRect);
            setStep('confirmGrid');
          } else {
            setSelectionRect(null); 
          }
        }
    }
    setIsDragging(false);
  };
  
  const handleMouseLeave = () => {
    setCrosshair(null);
    if (isDragging) {
        handleMouseUp();
    }
  }

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (isDragging || isCroppingEnabled) return; 

      const coords = getRelativeCoords(e);

      if (!isDragSelectionEnabled) {
          switch (step) {
            case 'selectTopLeft':
                setTopLeftPoint(coords);
                setStep('selectTopRight');
                return;
            case 'selectTopRight':
                setTopRightPoint(coords);
                setStep('selectBottomLeft');
                return;
            case 'selectBottomLeft':
                setBottomLeftPoint(coords);
                setStep('confirmGrid3pt');
                return;
          }
      }

      switch (step) {
        case 'controlPositive':
            setControlPositive(coords);
            setStep('controlNegative');
            break;
        case 'controlNegative':
            setControlNegative(coords);
            setStep('concentrations');
            break;
      }
  };

  const gridConfig = useMemo((): GridConfig | null => {
    if (isDragSelectionEnabled) {
        if (!selectionRect || colCount <= 0 || rowCount <= 0) return null;
        
        const rectWidth = selectionRect.end.x - selectionRect.start.x;
        const rectHeight = selectionRect.end.y - selectionRect.start.y;
        
        const dx = rectWidth / colCount;
        const dy = rectHeight / rowCount;

        return {
          origin: {
            x: selectionRect.start.x + dx / 2,
            y: selectionRect.start.y + dy / 2,
          },
          u: { x: dx, y: 0 },
          v: { x: 0, y: dy },
        };
    } else {
        if (!topLeftPoint || !topRightPoint || !bottomLeftPoint || colCount <= 1 || rowCount <= 1) return null;
        
        const u_vector = {
            x: (topRightPoint.x - topLeftPoint.x) / (colCount - 1),
            y: (topRightPoint.y - topLeftPoint.y) / (colCount - 1),
        };
        const v_vector = {
            x: (bottomLeftPoint.x - topLeftPoint.x) / (rowCount - 1),
            y: (bottomLeftPoint.y - topLeftPoint.y) / (rowCount - 1),
        };
        
        return {
            origin: topLeftPoint,
            u: u_vector,
            v: v_vector,
        };
    }
  }, [selectionRect, rowCount, colCount, isDragSelectionEnabled, topLeftPoint, topRightPoint, bottomLeftPoint]);

  const handleAnalyze = () => {
    if (gridConfig && controlNegative && controlPositive) {
      const parsedConcentrations = rowConcentrations.map(c => parseFloat(c)).filter(c => !isNaN(c) && c > 0);
      const numericConcentrations = rowConcentrations.map(c => parseFloat(c) || 0);

      if (parsedConcentrations.length < 2) {
        alert("Please enter at least two valid, positive concentrations to calculate IC50.");
        return;
      }
      
      const absoluteGridConfig: GridConfig = {
          origin: getAbsoluteCoords(gridConfig.origin),
          u: {
              x: getAbsoluteCoords({x: gridConfig.u.x, y: 0}).x - getAbsoluteCoords({x: 0, y: 0}).x,
              y: getAbsoluteCoords({x: 0, y: gridConfig.u.y}).y - getAbsoluteCoords({x: 0, y: 0}).y,
          },
          v: {
              x: getAbsoluteCoords({x: gridConfig.v.x, y: 0}).x - getAbsoluteCoords({x: 0, y: 0}).x,
              y: getAbsoluteCoords({x: 0, y: gridConfig.v.y}).y - getAbsoluteCoords({x: 0, y: 0}).y,
          }
      };
      
      onAnalysisComplete(
        absoluteGridConfig,
        rowCount,
        colCount,
        getAbsoluteCoords(controlNegative),
        getAbsoluteCoords(controlPositive),
        numericConcentrations,
        concentrationUnits,
        croppedImageUrl || undefined
      );
    }
  };
  
  const getDotStyle = (point: Point | null): React.CSSProperties => {
    if (!point) return { display: 'none' };
    return {
      position: 'absolute',
      left: `${point.x}px`,
      top: `${point.y}px`,
      transform: 'translate(-50%, -50%)',
      pointerEvents: 'none',
    };
  };

  const getRectStyle = (rect: {start: Point, end: Point} | null): React.CSSProperties => {
      if (!rect) return { display: 'none' };
      return {
          position: 'absolute',
          left: `${Math.min(rect.start.x, rect.end.x)}px`,
          top: `${Math.min(rect.start.y, rect.end.y)}px`,
          width: `${Math.abs(rect.end.x - rect.start.x)}px`,
          height: `${Math.abs(rect.end.y - rect.start.y)}px`,
          pointerEvents: 'none',
      };
  };

  const getCrosshairStyle = (): React.CSSProperties => {
    if (!crosshair) return { display: 'none' };
    return {
      position: 'absolute',
      left: `${crosshair.x}px`,
      top: `${crosshair.y}px`,
    };
  };

  const instructions = {
    selectGridArea: "Drag a rectangle to enclose the grid of wells you want to analyze.",
    confirmGrid: "Confirm the number of rows and columns within your selection.",
    selectTopLeft: "Click the center of the top-left well (e.g., A1).",
    selectTopRight: "Click the center of the top-right well of your grid (e.g., A12).",
    selectBottomLeft: "Click the center of the bottom-left well of your grid (e.g., H1).",
    confirmGrid3pt: "Confirm the number of rows and columns for your selected points.",
    controlPositive: "Click to set the 100% viability reference (e.g., an untreated well).",
    controlNegative: "Click to set the 0% viability reference (e.g., max concentration well).",
    concentrations: "Enter drug concentrations for each row in your selection.",
    done: "Ready to analyze."
  };
  const instruction = isCroppingEnabled ? "Drag a rectangle to crop the image." : instructions[step];
  
  const gridOverlay = useMemo(() => {
    if (!gridConfig || isCroppingEnabled) return null;
    
    const { origin, u, v } = gridConfig;

    const u_mag = Math.hypot(u.x, u.y);
    const v_mag = Math.hypot(v.x, v.y);
    if (u_mag === 0 || v_mag === 0) return null;

    const WELL_RADIUS_FACTOR = 0.30;
    const radius = Math.min(u_mag, v_mag) * WELL_RADIUS_FACTOR;

    if (!isFinite(radius) || radius <= 0) return null;

    const points = [];
    for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < colCount; c++) {
            points.push({
                x: origin.x + c * u.x + r * v.x,
                y: origin.y + c * u.y + r * v.y,
            });
        }
    }
    return points.map((p, i) => (
        <div 
            key={i} 
            className="absolute rounded-full border-2 border-yellow-400 bg-yellow-400/20 box-border pointer-events-none" 
            style={{ 
                left: p.x, 
                top: p.y,
                width: radius * 2,
                height: radius * 2,
                transform: 'translate(-50%, -50%)',
            }}
        ></div>
    ));
  }, [gridConfig, rowCount, colCount, isCroppingEnabled]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h2 className="text-2xl font-bold">Calibrate Plate</h2>
      </div>
      <p className="text-gray-600 dark:text-gray-400 font-semibold h-6">{isApplyingCrop ? 'Applying crop...' : instruction}</p>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        <div 
            ref={containerRef}
            className="relative inline-block border rounded-lg overflow-hidden shadow-md col-span-1 md:col-span-2"
        >
          <img
            ref={imageRef}
            src={displayImageUrl}
            alt="Well Plate"
            className="max-w-full max-h-[70vh] block"
          />
          <div 
            className="cursor-crosshair"
            style={overlayStyle}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onClick={handleOverlayClick}
          >
            {isDragging && isCroppingEnabled && <div style={getRectStyle(cropRect)} className="absolute border-2 border-dashed border-red-500 bg-red-500/20"></div>}
            {!isDragging && cropRect && <div style={getRectStyle(cropRect)} className="absolute border-2 border-dashed border-red-500 bg-red-500/20"></div>}

            {isDragging && isDragSelectionEnabled && <div style={getRectStyle(selectionRect)} className="absolute border-2 border-dashed border-yellow-400 bg-yellow-400/20"></div>}
            {!isDragging && selectionRect && isDragSelectionEnabled && <div style={getRectStyle(selectionRect)} className="absolute border-2 border-green-500 bg-green-500/20"></div>}
            
            {gridOverlay}
            
            {!isDragSelectionEnabled && topLeftPoint && <div style={getDotStyle(topLeftPoint)} className="w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>}
            {!isDragSelectionEnabled && topRightPoint && <div style={getDotStyle(topRightPoint)} className="w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>}
            {!isDragSelectionEnabled && bottomLeftPoint && <div style={getDotStyle(bottomLeftPoint)} className="w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>}

            {controlPositive && <div style={getDotStyle(controlPositive)} className="w-3 h-3 bg-fuchsia-500 rounded-full border-2 border-white"></div>}
            {controlNegative && <div style={getDotStyle(controlNegative)} className="w-3 h-3 bg-cyan-400 rounded-full border-2 border-white"></div>}

            {crosshair && (
                <div style={getCrosshairStyle()} className="pointer-events-none absolute inset-0">
                    <div className="absolute top-1/2 -translate-y-1/2 left-0 w-full h-px bg-white/50" style={{top: `${crosshair.y}px`}}></div>
                    <div className="absolute left-1/2 -translate-x-1/2 top-0 h-full w-px bg-white/50" style={{left: `${crosshair.x}px`}}></div>
                </div>
            )}
          </div>
        </div>
        <div className="space-y-4">
            <div className="p-4 border rounded-lg dark:border-gray-600">
                <h3 className="font-semibold text-lg mb-2">Plate Setup</h3>
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label htmlFor="drag-toggle" className="font-medium text-sm">Enable Drag Selection</label>
                      <button 
                          id="drag-toggle"
                          onClick={() => setIsDragSelectionEnabled(prev => !prev)}
                          className={`px-3 py-1 w-16 text-sm font-semibold rounded-full transition-colors ${isDragSelectionEnabled ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-600'}`}
                      >
                          {isDragSelectionEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                     <div>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">Optional: Crop to a smaller area before calibration.</p>
                        <div className="flex gap-2">
                            <button onClick={() => { setIsCroppingEnabled(true); handleResetPoints(); }} disabled={isCroppingEnabled || !!croppedImageUrl} className="px-3 py-1 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm">
                                Enable
                            </button>
                            {isCroppingEnabled && cropRect && (
                                <button onClick={handleConfirmCrop} disabled={isApplyingCrop} className="px-3 py-1 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm">
                                    Confirm Crop
                                </button>
                            )}
                            <button onClick={handleResetCrop} disabled={!croppedImageUrl && !isCroppingEnabled} className="px-3 py-1 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm">
                                Reset
                            </button>
                        </div>
                    </div>
                </div>
            </div>

          {step === 'confirmGrid' && selectionRect && isDragSelectionEnabled && !isCroppingEnabled && (
            <div className="p-4 border rounded-lg dark:border-gray-600">
                <h3 className="font-semibold text-lg mb-2">Confirm Grid</h3>
                <div className="flex flex-col gap-3">
                    <label>Rows: <input type="number" min="1" value={rowCount} onChange={e => setRowCount(parseInt(e.target.value) || 1)} className="w-20 ml-2 px-2 py-1 border rounded bg-white dark:bg-gray-700 dark:border-gray-500" /></label>
                    <label>Cols: <input type="number" min="1" value={colCount} onChange={e => setColCount(parseInt(e.target.value) || 1)} className="w-20 ml-2 px-2 py-1 border rounded bg-white dark:bg-gray-700 dark:border-gray-500" /></label>
                </div>
                <button onClick={() => setStep('controlPositive')} className="mt-4 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700">Confirm Grid</button>
            </div>
          )}
          {step === 'confirmGrid3pt' && !isDragSelectionEnabled && !isCroppingEnabled && (
            <div className="p-4 border rounded-lg dark:border-gray-600">
                <h3 className="font-semibold text-lg mb-2">Confirm Grid</h3>
                <div className="flex flex-col gap-3">
                    <label>Rows: <input type="number" min="2" value={rowCount} onChange={e => setRowCount(parseInt(e.target.value) || 2)} className="w-20 ml-2 px-2 py-1 border rounded bg-white dark:bg-gray-700 dark:border-gray-500" /></label>
                    <label>Cols: <input type="number" min="2" value={colCount} onChange={e => setColCount(parseInt(e.target.value) || 2)} className="w-20 ml-2 px-2 py-1 border rounded bg-white dark:bg-gray-700 dark:border-gray-500" /></label>
                </div>
                <button onClick={() => setStep('controlPositive')} className="mt-4 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700">Confirm Grid</button>
            </div>
          )}
          {(step === 'concentrations' || step === 'done') && !isCroppingEnabled && (
              <div className="p-4 border rounded-lg dark:border-gray-600">
                <h3 className="text-lg font-semibold mb-2">Drug Concentrations by Row</h3>
                <div className="flex items-center gap-4 mb-4">
                  <label htmlFor="units" className="font-medium">Units:</label>
                  <select id="units" value={concentrationUnits} onChange={(e) => setConcentrationUnits(e.target.value)} className="px-2 py-1 border rounded bg-white dark:bg-gray-700 dark:border-gray-500">
                    <option value="nM">nM</option>
                    <option value="µM">µM</option>
                    <option value="mM">mM</option>
                  </select>
                </div>
                <div className="flex flex-col gap-3 mt-4 max-h-60 overflow-y-auto">
                    {rowConcentrations.map((conc, index) => (
                        <div key={index} className="flex items-center gap-2">
                            <label htmlFor={`row-${index}`} className="text-sm font-medium w-16">Row {String.fromCharCode(65 + index)}</label>
                            <input id={`row-${index}`} type="number" placeholder="e.g., 100" value={conc} onChange={(e) => {
                                const newConcentrations = [...rowConcentrations];
                                newConcentrations[index] = e.target.value;
                                setRowConcentrations(newConcentrations);
                            }} className="w-full px-2 py-1 border rounded bg-white dark:bg-gray-700 dark:border-gray-500" />
                        </div>
                    ))}
                </div>
                {step === 'concentrations' && <button onClick={() => setStep('done')} className="mt-4 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700">Confirm Concentrations</button>}
              </div>
          )}
        </div>
      </div>

      <div className="flex gap-4 mt-4">
        <button onClick={handleAnalyze} disabled={step !== 'done' || isCroppingEnabled} className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg shadow-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors">
          Analyze
        </button>
        <button onClick={handleResetPoints} disabled={isCroppingEnabled} className="px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
          Reset Selection
        </button>
        <button onClick={onCancel} className="px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500 transition-colors">
          Cancel
        </button>
      </div>
    </div>
  );
};