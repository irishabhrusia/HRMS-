import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Search, Trash2, Upload } from 'lucide-react';
import { api, getToken } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Pill, Stat, COLORS } from '../ui.jsx';

const TYPES = ['ID proof', 'Address proof', 'Education', 'Experience letter', 'Offer letter', 'Other'];
const MAX_FILE_BYTES = 1024 * 1024;
const humanSize = (bytes) => bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
const megabytes = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
const displayName = (document) => document.title || document.originalName;

const detectFileType = async (file) => {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') return 'application/pdf';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) return 'image/png';
  return null;
};
const loadImage = (file) => new Promise((resolve, reject) => {
  const image = new Image();
  const url = URL.createObjectURL(file);
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be read.')); };
  image.src = url;
});
const canvasBlob = (image, maxSide, quality) => new Promise((resolve) => {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(resolve, 'image/jpeg', quality);
});
const compressImage = async (file) => {
  const image = await loadImage(file);
  for (const maxSide of [1600, 1200]) {
    for (const quality of [0.7, 0.6, 0.5, 0.4]) {
      const blob = await canvasBlob(image, maxSide, quality);
      if (blob && blob.size <= MAX_FILE_BYTES) {
        const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        return { file: new File([blob], name, { type: 'image/jpeg' }), reduced: true };
      }
    }
  }
  throw new Error('This image is too large even after reducing it. Please use a smaller image.');
};

function DocumentTable({ documents, onDownload, onDelete, deletingId, emptyMessage }) {
  return <div className="tw"><table>
    <thead><tr><th>Type</th><th>Name</th><th>File</th><th>Size</th><th>Uploaded</th><th>Actions</th></tr></thead>
    <tbody>{documents.length ? documents.map((document) => (
      <tr key={document._id}>
        <td>{document.type}</td><td>{displayName(document)}</td><td>{document.originalName}</td><td>{humanSize(document.size)}</td>
        <td>{new Date(document.uploadedAt).toLocaleDateString('en-GB')}</td>
        <td className="act">
          <button className="icon-btn" aria-label="Download document" title="Download" onClick={() => onDownload(document)}><Download size={16} color="#2f80ed" /></button>
          <button className="icon-btn" aria-label="Delete document" title="Delete" disabled={deletingId === document._id} onClick={() => onDelete(document)}><Trash2 size={16} color="#eb5757" /></button>
        </td>
      </tr>
      )) : <tr><td colSpan={6}>{emptyMessage}</td></tr>}</tbody>
  </table></div>;
}

export default function Documents({ role }) {
  const admin = ['superadmin', 'admin'].includes(role);
  const [documents, setDocuments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [usage, setUsage] = useState({ usedBytes: 0, capBytes: 0 });
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [type, setType] = useState(TYPES[0]);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [photoNote, setPhotoNote] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadEmployeeDocuments = async () => setDocuments(await api('/documents/me'));
  const loadAdminData = async () => {
    const [summary, storageUsage] = await Promise.all([api('/documents/summary'), api('/documents/usage')]);
    setEmployees(summary);
    setUsage(storageUsage);
  };
  const loadSelectedDocuments = async (employeeId) => setDocuments(await api(`/documents?employee=${employeeId}`));

  useEffect(() => {
    let active = true;
    setLoading(true);
    (admin ? Promise.all([api('/documents/summary'), api('/documents/usage')]).then(([summary, storageUsage]) => {
      if (active) { setEmployees(summary); setUsage(storageUsage); }
    }) : api('/documents/me').then((rows) => { if (active) setDocuments(rows); }))
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [admin]);

  const download = async (fileRecord) => {
    try {
      setError('');
      const response = await fetch(`/api/documents/${fileRecord._id}/file`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Unable to download document.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = fileRecord.originalName;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(err.message); }
  };
  const remove = async (document) => {
    const ok = await confirmModal({
      title: 'Delete Document?',
      message: `Delete "${displayName(document)}"?`
    });
    if (!ok) return;
    try {
      setDeletingId(document._id);
      setError('');
      await api(`/documents/${document._id}`, { method: 'DELETE' });
      if (admin) {
        await Promise.all([loadSelectedDocuments(selectedEmployee._id), loadAdminData()]);
      } else {
        await loadEmployeeDocuments();
      }
    } catch (err) { setError(err.message); }
    finally { setDeletingId(''); }
  };
  const upload = async (event) => {
    event.preventDefault();
    if (!file) return setError('Choose a file to upload');
    if (type === 'Other' && !title.trim()) return setError('Enter a name for this document');
    if (type !== 'Other' && title.trim().length > 100) return setError('Document name must be 100 characters or fewer');
    setSaving(true);
    setError('');
    setSuccess('');
    setPhotoNote('');
    try {
      let uploadFile = file;
      let reduced = false;
      const actualType = await detectFileType(file);
      if (actualType === 'application/pdf') {
        if (file.size > MAX_FILE_BYTES) throw new Error('This PDF is larger than 1 MB. Please compress it and try again.');
      } else if (actualType === 'image/jpeg' || actualType === 'image/png') {
        const result = await compressImage(file);
        uploadFile = result.file;
        reduced = result.reduced;
      } else {
        throw new Error('Only PDF, JPG and PNG files are allowed');
      }
      if (reduced) setPhotoNote(`Photo reduced to ${(uploadFile.size / 1024).toFixed(1)} KB`);
      const formData = new FormData();
      formData.append('type', type);
      formData.append('title', title);
      formData.append('file', uploadFile);
      const response = await fetch('/api/documents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: formData
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to upload document.');
      await loadEmployeeDocuments();
      setTitle('');
      setFile(null);
      event.target.reset();
      setSuccess('Document uploaded successfully.');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const filteredEmployees = employees.filter((employee) => `${employee.name} ${employee.dept}`.toLowerCase().includes(search.toLowerCase()));
  const usagePercent = usage.capBytes > 0 ? usage.usedBytes / usage.capBytes * 100 : 0;
  const documentTable = <DocumentTable documents={documents} onDownload={download} onDelete={remove} deletingId={deletingId} emptyMessage={admin ? 'No documents uploaded yet.' : 'You have not uploaded any documents yet.'} />;

  return (
    <>
      <div className="row"><div><h1>Documents</h1><p className="sub">{admin ? 'Manage employee documents and storage.' : 'Upload and manage your documents.'}</p></div></div>
      {error && <div className="err" role="alert">{error}</div>}
      {admin ? (
        <>
          <div className="grid4"><div>{usage.capBytes > 0 && usagePercent > 90 && <div className="documents-cap-warning"><Pill s="Failed" /> Storage is over 90% of capacity</div>}<Stat icon={Upload} color="#14b8a6" label="Storage used" value={megabytes(usage.usedBytes)} note={usage.capBytes > 0 ? `of ${megabytes(usage.capBytes)}` : undefined} /></div></div>
          {selectedEmployee ? (
            <>
              <div className="row"><div><button className="btn" onClick={() => { setSelectedEmployee(null); setDocuments([]); setError(''); }}><ArrowLeft size={16} /> All employees</button><h2 className="documents-heading">{selectedEmployee.name}</h2><p className="sub">{selectedEmployee.dept}</p></div></div>
              <Card title="Employee documents">{loading ? <p className="sub">Loading documents…</p> : documentTable}</Card>
            </>
          ) : (
            <Card title={`Employees (${employees.length})`} right={<div className="search"><Search size={16} color="#2f80ed" /><input placeholder="Search employees" value={search} onChange={(event) => setSearch(event.target.value)} /></div>}>
              {loading ? <p className="sub">Loading employees…</p> : <div className="tw"><table>
                <thead><tr><th>Employee</th><th>Department</th><th>Documents</th></tr></thead>
                <tbody>{filteredEmployees.length ? filteredEmployees.map((employee, index) => <tr key={employee._id} className="documents-employee-row" onClick={async () => {
                  setSelectedEmployee(employee);
                  setLoading(true);
                  setError('');
                  try { await loadSelectedDocuments(employee._id); }
                  catch (err) { setError(err.message); }
                  finally { setLoading(false); }
                }}>
                  <td><span className="av" style={{ background: COLORS[index % COLORS.length] + '22', color: COLORS[index % COLORS.length] }}>{employee.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</span>{employee.name}</td><td>{employee.dept}</td><td>{employee.count}</td>
                </tr>) : <tr><td colSpan={3}>No employees found.</td></tr>}</tbody>
              </table></div>}
            </Card>
          )}
        </>
      ) : (
        <>
          <div className="grid4"><Stat icon={Upload} color="#14b8a6" label="Documents uploaded" value={documents.length} /></div>
          <Card title="Upload document">
            <form className="documents-upload" onSubmit={upload}>
              <label>Document type</label><select value={type} onChange={(event) => setType(event.target.value)}>{TYPES.map((value) => <option key={value}>{value}</option>)}</select>
              <label>{type === 'Other' ? 'Document name' : 'Document name (optional)'}</label><input maxLength="100" required={type === 'Other'} value={title} onChange={(event) => setTitle(event.target.value)} />
              <label>Choose file</label><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => setFile(event.target.files?.[0] || null)} />
              <small className="documents-helper">PDF, JPG or PNG, up to 1 MB per file. Photos are reduced automatically.</small>
              {photoNote && <p className="documents-photo-note">{photoNote}</p>}
              {success && <p className="documents-success" role="status">{success}</p>}
              <div className="modal-f"><button className="btn p" type="submit" disabled={saving}>{saving ? 'Uploading…' : 'Upload'}</button></div>
            </form>
          </Card>
          <div style={{ height: 12 }} />
          <Card title="My documents">{loading ? <p className="sub">Loading documents…</p> : documentTable}</Card>
        </>
      )}
    </>
  );
}
