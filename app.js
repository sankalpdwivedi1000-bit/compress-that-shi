document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    
    // States
    const uploadState = document.getElementById('upload-state');
    const configState = document.getElementById('config-state');
    const loadingState = document.getElementById('loading-state');
    const resultState = document.getElementById('result-state');
    const presetsState = document.getElementById('presets-state');
    
    // Config Elements
    const originalFilename = document.getElementById('original-filename');
    const originalSizeBadge = document.getElementById('original-size-badge');
    const targetSizeInput = document.getElementById('target-size');
    const sizeUnitSelect = document.getElementById('size-unit');
    const btnCancel = document.getElementById('btn-cancel');
    const btnCompress = document.getElementById('btn-compress');
    
    // Modal Elements
    const modal = document.getElementById('quality-modal');
    const btnModalYes = document.getElementById('btn-modal-yes');
    const btnModalNo = document.getElementById('btn-modal-no');

    // Presets Elements
    const presetHigh = document.getElementById('preset-high');
    const presetMedium = document.getElementById('preset-medium');
    const presetLow = document.getElementById('preset-low');
    const presetHighSize = document.getElementById('preset-high-size');
    const presetMediumSize = document.getElementById('preset-medium-size');
    const presetLowSize = document.getElementById('preset-low-size');
    const btnCancelPresets = document.getElementById('btn-cancel-presets');
    
    // Result Elements
    const previewOriginal = document.getElementById('preview-original');
    const previewCompressed = document.getElementById('preview-compressed');
    const sizeOriginal = document.getElementById('size-original');
    const sizeCompressed = document.getElementById('size-compressed');
    const btnDownload = document.getElementById('btn-download');
    const btnStartOver = document.getElementById('btn-start-over');
    const warningAlert = document.getElementById('warning-alert');

    // App State
    let currentFile = null;
    let originalObjectURL = null;
    let compressedObjectURL = null;
    let pendingTargetSizeBytes = null;

    // Helper: format bytes
    function formatBytes(bytes, decimals = 2) {
        if (!+bytes) return '0 Bytes';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
    }

    // Helper: switch state
    function switchState(targetState) {
        [uploadState, configState, loadingState, resultState, presetsState].forEach(el => {
            if (el) {
                el.classList.remove('active');
                el.classList.add('hidden');
            }
        });
        if (targetState) {
            targetState.classList.remove('hidden');
            // trigger reflow to restart animation
            void targetState.offsetWidth;
            targetState.classList.add('active');
        }
    }

    // Handle File Selection
    async function handleFile(file) {
        if (!file) return;
        
        // Convert HEIC/HEIF to JPEG first
        if (file.name.toLowerCase().endsWith('.heic') || file.type.match(/image\/(heic|heif)/i)) {
            switchState(loadingState);
            try {
                const convertedBlob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
                const finalBlob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
                const convertedFile = new File([finalBlob], file.name.replace(/\.heic$/i, '.jpg'), { type: 'image/jpeg' });
                return handleFile(convertedFile); // recursive call with the new jpeg
            } catch (error) {
                console.error("HEIC conversion error:", error);
                alert("Could not process HEIC/Live Photo. Try a different image.");
                switchState(uploadState);
                return;
            }
        }

        if (file.name.toLowerCase().match(/\.(pdf|ppt|pptx|doc|docx)$/i) || file.type.match(/(pdf|presentation|document)/i)) {
            alert('This tool is an image compressor. PDFs, PPTs, and other documents are built differently and cannot be compressed here. Please upload an image file instead!');
            return;
        }

        if (!file.type.match(/image\//i)) {
            alert('Please upload a valid image file. We accept almost all image types, including Live Photos (HEIC).');
            return;
        }

        currentFile = file;
        
        // Populate config screen
        originalFilename.textContent = file.name;
        originalSizeBadge.textContent = formatBytes(file.size);
        
        // Suggest a target size (e.g. 50% of original, default to KB)
        const kbSize = file.size / 1024;
        const suggestedKB = Math.max(kbSize * 0.5, 10); // at least 10KB
        
        const mbOption = sizeUnitSelect.querySelector('option[value="MB"]');
        if (file.size < 1048576) {
            // Force KB if < 1MB
            mbOption.style.display = 'none';
            targetSizeInput.value = Math.round(suggestedKB);
            sizeUnitSelect.value = 'KB';
        } else {
            // Show both KB and MB if >= 1MB
            mbOption.style.display = 'block';
            if (suggestedKB > 1024) {
                targetSizeInput.value = (suggestedKB / 1024).toFixed(1);
                sizeUnitSelect.value = 'MB';
            } else {
                targetSizeInput.value = Math.round(suggestedKB);
                sizeUnitSelect.value = 'KB';
            }
        }

        switchState(configState);
    }

    // Event Listeners for Drag & Drop
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFile(files[0]);
    });

    // Click to upload
    dropZone.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', function() {
        handleFile(this.files[0]);
        this.value = ''; // Reset
    });

    // Paste event
    document.addEventListener('paste', (e) => {
        // Only handle paste if we're in the upload state
        if (!uploadState.classList.contains('active')) return;
        
        const items = e.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const blob = items[i].getAsFile();
                // create a mock name
                const ext = blob.type.split('/')[1] || 'png';
                const file = new File([blob], `pasted-image.${ext}`, { type: blob.type });
                handleFile(file);
                break;
            }
        }
    });

    // Cancel Configuration
    btnCancel.addEventListener('click', () => {
        currentFile = null;
        switchState(uploadState);
    });

    // Start Compression Flow
    btnCompress.addEventListener('click', () => {
        const targetValue = parseFloat(targetSizeInput.value);
        if (isNaN(targetValue) || targetValue <= 0) {
            alert('Please enter a valid target size.');
            return;
        }

        const isMB = sizeUnitSelect.value === 'MB';
        const targetSizeMB = isMB ? targetValue : targetValue / 1024;
        const targetSizeBytes = targetSizeMB * 1024 * 1024;

        if (targetSizeBytes >= currentFile.size) {
            alert(`The target size (${formatBytes(targetSizeBytes)}) is larger than or equal to the original size (${formatBytes(currentFile.size)}).`);
            return;
        }

        pendingTargetSizeBytes = targetSizeBytes;

        if (targetSizeBytes < currentFile.size * 0.30) {
            // Show quality warning modal
            modal.classList.add('active');
        } else {
            // Proceed normally
            doCompression(targetSizeBytes, true);
        }
    });

    // Modal - Yes, compress anyway
    btnModalYes.addEventListener('click', () => {
        modal.classList.remove('active');
        doCompression(pendingTargetSizeBytes, false); // false = allow reducing resolution to hit extreme target
    });

    // Modal - No, show other options
    btnModalNo.addEventListener('click', () => {
        modal.classList.remove('active');
        
        switchState(presetsState);
        
        // Calculate preset sizes
        const highSize = currentFile.size * 0.05;
        const mediumSize = currentFile.size * 0.30;
        const lowSize = currentFile.size * 0.60;
        
        presetHighSize.textContent = formatBytes(highSize);
        presetMediumSize.textContent = formatBytes(mediumSize);
        presetLowSize.textContent = formatBytes(lowSize);
        
        // Setup preset clicks
        presetHigh.onclick = () => doCompression(highSize, false);
        presetMedium.onclick = () => doCompression(mediumSize, true);
        presetLow.onclick = () => doCompression(lowSize, true);
    });

    // Cancel Presets
    btnCancelPresets.addEventListener('click', () => {
        switchState(configState);
    });

    // Execute Compression
    async function doCompression(targetSizeBytes, keepResolution) {
        switchState(loadingState);
        warningAlert.classList.add('hidden');

        try {
            const targetSizeMB = targetSizeBytes / 1024 / 1024;
            const options = {
                maxSizeMB: targetSizeMB,
                useWebWorker: true,
                alwaysKeepResolution: keepResolution 
            };

            let compressedFile = await imageCompression(currentFile, options);
            
            // Extreme fallback if we didn't hit the target size
            if (compressedFile.size > targetSizeBytes * 1.05) {
                let currentBlob = compressedFile;
                let scale = 0.9;
                let quality = 0.8;
                
                while (currentBlob.size > targetSizeBytes * 1.05 && scale > 0.05) {
                    const img = await createImageBitmap(currentBlob);
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, img.width * scale);
                    canvas.height = Math.max(1, img.height * scale);
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    
                    currentBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
                    
                    if (currentBlob.size > targetSizeBytes * 1.05) {
                        scale -= 0.1;
                        quality = Math.max(0.1, quality - 0.1);
                    }
                }
                compressedFile = new File([currentBlob], currentFile.name, { type: currentBlob.type });
            }

            // If the user wants EXACT size and we are under it, pad the file with empty bytes
            if (compressedFile.size < targetSizeBytes) {
                const paddingSize = Math.floor(targetSizeBytes - compressedFile.size);
                if (paddingSize > 0) {
                    const padding = new Uint8Array(paddingSize);
                    compressedFile = new File([compressedFile, padding], currentFile.name, { type: compressedFile.type });
                }
            }

            // Clean up previous URLs
            if (originalObjectURL) URL.revokeObjectURL(originalObjectURL);
            if (compressedObjectURL) URL.revokeObjectURL(compressedObjectURL);

            originalObjectURL = URL.createObjectURL(currentFile);
            compressedObjectURL = URL.createObjectURL(compressedFile);

            // Populate Result Screen
            previewOriginal.src = originalObjectURL;
            previewCompressed.src = compressedObjectURL;
            
            sizeOriginal.textContent = formatBytes(currentFile.size);
            sizeCompressed.textContent = formatBytes(compressedFile.size);
            
            // Setup Download Link
            const newName = currentFile.name.replace(/\.[^/.]+$/, "") + "_compressed" + (compressedFile.type === 'image/webp' ? '.webp' : (compressedFile.type === 'image/jpeg' ? '.jpg' : '.png'));
            btnDownload.href = compressedObjectURL;
            btnDownload.download = newName;

            // Check if we missed the target significantly (e.g. by > 20%)
            if (compressedFile.size > targetSizeBytes * 1.2) {
                warningAlert.textContent = `Note: We compressed it as much as possible, but couldn't quite hit ${formatBytes(targetSizeBytes)}.`;
                warningAlert.classList.remove('hidden');
            }

            switchState(resultState);
            
        } catch (error) {
            console.error('Compression error:', error);
            alert('An error occurred during compression. ' + error.message);
            switchState(configState);
        }
    }

    // Start Over
    btnStartOver.addEventListener('click', () => {
        if (originalObjectURL) URL.revokeObjectURL(originalObjectURL);
        if (compressedObjectURL) URL.revokeObjectURL(compressedObjectURL);
        currentFile = null;
        switchState(uploadState);
    });
});
