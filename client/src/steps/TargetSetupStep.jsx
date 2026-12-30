import React, { useState, useRef } from 'react';
import { useAudit } from '../context/AuditContext.jsx';
import { validateTarget } from '../utils/validateTarget.js';
import './TargetSetupStep.css';

export function TargetSetupStep({ onNavigateNext }) {
  const { targets, addTarget, removeTarget, startScan, scanStatus } = useAudit();
  const [inputVal, setInputVal] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const handleAdd = (e) => {
    e.preventDefault();
    setErrorMsg('');
    const validation = validateTarget(inputVal, targets);
    if (!validation.valid) {
      setErrorMsg(validation.error);
      if (validation.error && validation.error.includes('already been added')) {
        setInputVal('');
      }
      return;
    }
    addTarget(validation.normalized);
    setInputVal('');
  };

  const handleFiles = (files) => {
    setErrorMsg('');
    for (const file of files) {
      const fileName = file.name || '';
      const isHtml = /\.html?$/i.test(fileName) || file.type === 'text/html';
      if (!isHtml) {
        setErrorMsg('Only .html and .htm files are supported.');
        continue;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target.result;
        const targetObj = { filename: fileName, content };
        const targetIdentifier = fileName;
        const validation = validateTarget(targetIdentifier, targets);
        if (!validation.valid) {
          setErrorMsg(validation.error);
          return;
        }
        addTarget(targetObj);
      };
      reader.onerror = () => {
        setErrorMsg(`Failed to read uploaded file: ${fileName}`);
      };
      reader.readAsText(file);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleRunScan = async () => {
    if (targets.length === 0) return;
    await startScan();
    if (onNavigateNext) {
      onNavigateNext();
    }
  };

  return (
    <div className="card target-setup-container">
      <h2 className="target-setup-title">Audit Target Setup</h2>
      <p className="target-setup-desc">
        Add URLs or local file paths (e.g., tests/unit/index.html) or drop HTML files to scan for WCAG and ADA compliance.
      </p>

      <form onSubmit={handleAdd} className="target-form">
        <label htmlFor="target-input" className="target-label">
          Target URL or File Path
        </label>
        <div className="target-input-row">
          <input
            id="target-input"
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="https://example.com or tests/unit/index.html"
            className="target-input"
          />
          <button type="submit" className="btn-primary">
            Add Target
          </button>
        </div>
      </form>

      <div
        className={`target-dropzone ${dragActive ? 'drag-active' : ''}`}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <p className="target-dropzone-text">
          Drag and drop .html or .htm files here, or click to browse
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".html,.htm,text/html"
          multiple
          onChange={handleFileChange}
          className="target-file-input"
          id="file-upload-input"
          aria-label="Upload HTML files"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="target-browse-btn"
        >
          Browse Files
        </button>
      </div>

      {errorMsg && (
        <div role="alert" aria-live="polite" className="target-inline-error">
          {errorMsg}
        </div>
      )}

      <div className="target-list-section">
        <h3 className="target-list-title">Configured Targets ({targets.length})</h3>
        {targets.length === 0 ? (
          <p className="target-empty-text">No targets added yet. Please add at least one target URL or file.</p>
        ) : (
          <ul className="target-list">
            {targets.map((t, index) => {
              const label = typeof t === 'object' && t !== null ? t.filename : t;
              return (
                <li key={index} className="target-list-item">
                  <span className="target-item-text">{label}</span>
                  <button
                    type="button"
                    onClick={() => removeTarget(index)}
                    className="target-remove-btn"
                    aria-label={`Remove target ${label}`}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="target-actions-row">
        <button
          type="button"
          disabled={targets.length === 0 || scanStatus === 'loading'}
          onClick={handleRunScan}
          className="btn-primary"
        >
          {scanStatus === 'loading' ? 'Running Scan...' : 'Start Automated Scan'}
        </button>
      </div>
    </div>
  );
}

export default TargetSetupStep;
