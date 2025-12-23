import Encoding from 'encoding-japanese';
import JSZip from 'jszip';
import './style.css';

document.querySelector('#app').innerHTML = `
  <div class="card">
    <h1>CSV Encoding Converter</h1>
    <p>GA4などのUTF-8 CSVをExcel用(Shift-JIS)に一括変換します。<br><small>※ファイルはサーバーに送信されず、ブラウザ内で処理されます。</small></p>
    
    <div id="dropZone" class="drop-zone">
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
      </svg>
      <p>ファイルをドラッグ＆ドロップ、またはクリックして選択</p>
      <input type="file" id="fileInput" multiple accept=".csv" style="display: none;">
    </div>

    <div id="fileList" class="file-list"></div>

    <div class="actions">
      <button id="convertBtn" disabled>一括変換して保存</button>
      <button id="clearBtn" style="background: rgba(255,255,255,0.05); color: #94a3b8; box-shadow: none;" disabled>クリア</button>
    </div>
  </div>
`;

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileList = document.getElementById('fileList');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');

let selectedFiles = [];

// Drag & Drop event listeners
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('active');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('active'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('active');
  handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

function handleFiles(files) {
  const newFiles = Array.from(files).filter(file => file.name.endsWith('.csv'));
  selectedFiles = [...selectedFiles, ...newFiles];
  renderFileList();
  updateButtons();
}

function renderFileList() {
  fileList.innerHTML = selectedFiles.map((file, index) => `
    <div class="file-item">
      <div class="file-info">
        <svg style="width:24px;height:24px;color:#818cf8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <span>${file.name}</span>
      </div>
      <span class="status-badge ${file.status === 'done' ? 'status-done' : 'status-pending'}">
        ${file.status === 'done' ? '完了' : '待機中'}
      </span>
    </div>
  `).join('');
}

function updateButtons() {
  convertBtn.disabled = selectedFiles.length === 0;
  clearBtn.disabled = selectedFiles.length === 0;
}

clearBtn.addEventListener('click', () => {
  selectedFiles = [];
  renderFileList();
  updateButtons();
});

convertBtn.addEventListener('click', async () => {
  convertBtn.disabled = true;
  convertBtn.textContent = '処理中...';

  const zip = new JSZip();

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    try {
      const arrayBuffer = await file.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);

      // 文字コード自動判別
      const detected = Encoding.detect(uint8Array);

      // Shift-JIS (Windows-31J) へ変換
      const converted = Encoding.convert(uint8Array, {
        to: 'SJIS',
        from: detected,
        type: 'uint8'
      });

      zip.file(file.name.replace('.csv', '_sjis.csv'), converted);
      selectedFiles[i].status = 'done';
      renderFileList();
    } catch (error) {
      console.error(error);
      selectedFiles[i].status = 'error';
    }
  }

  if (selectedFiles.length === 1) {
    // 1つの場合は直接ダウンロード
    const file = selectedFiles[0];
    const arrayBuffer = await file.arrayBuffer();
    const converted = Encoding.convert(new Uint8Array(arrayBuffer), {
      to: 'SJIS',
      from: Encoding.detect(new Uint8Array(arrayBuffer)),
      type: 'uint8'
    });
    downloadBlob(new Blob([new Uint8Array(converted)]), file.name.replace('.csv', '_sjis.csv'));
  } else {
    // 複数の場合はZIPでダウンロード
    const content = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });
    downloadBlob(content, 'converted_csvs.zip');
  }

  convertBtn.textContent = '完了';
  setTimeout(() => {
    convertBtn.textContent = '一括変換して保存';
    updateButtons();
  }, 3000);
});

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
