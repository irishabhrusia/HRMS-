import { useEffect, useState } from 'react';
import { BriefcaseBusiness, Pencil, Plus, Trash2, UserRoundSearch, Users } from 'lucide-react';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Modal, Pill, Stat } from '../ui.jsx';

const emptyJob = { title: '', dept: '', location: '', description: '', status: 'Open' };
const emptyCandidate = { name: '', email: '', job: '', stage: 'Applied' };
const stages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];

export default function Recruitment({ role }) {
  const [tab, setTab] = useState('jobs');
  const [jobs, setJobs] = useState(null);
  const [candidates, setCandidates] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const canManage = ['superadmin', 'admin', 'manager'].includes(role);

  const reload = async () => {
    try {
      const [jobRows, candidateRows] = await Promise.all([
        api('/jobs'),
        canManage ? api('/candidates') : Promise.resolve([])
      ]);
      setJobs(jobRows);
      setCandidates(candidateRows);
      setLoadError('');
    } catch (err) {
      setJobs([]);
      setCandidates([]);
      setLoadError(err.message);
    }
  };
  useEffect(() => { reload(); }, [role]);

  const save = async () => {
    try {
      const candidateForm = form.kind === 'candidate';
      if (candidateForm && !jobs.some((job) => job._id === form.job))
        return setError('Choose a job opening for this candidate.');
      const payload = { ...form };
      delete payload.kind;
      const resource = candidateForm ? 'candidates' : 'jobs';
      const editing = Boolean(form._id);
      await api(editing ? `/${resource}/${form._id}` : `/${resource}`, {
        method: editing ? 'PUT' : 'POST', body: payload
      });
      setForm(null);
      setError('');
      await reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async (kind, row) => {
    const label = kind === 'jobs' ? row.title : row.name;
    const ok = await confirmModal({
      title: kind === 'jobs' ? 'Delete Job Opening?' : 'Delete Candidate?',
      message: `Delete ${label}?`
    });
    if (!ok) return;
    try {
      await api(`/${kind}/${row._id}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setLoadError(err.message);
    }
  };

  if (!jobs || !candidates) return <p>{loadError || 'Loading recruitment…'}</p>;
  const openJobs = jobs.filter((job) => job.status === 'Open').length;
  return (
    <>
      <div className="row">
        <div><h1>Recruitment / ATS</h1><p className="sub">Manage open positions and track candidates through your hiring pipeline.</p></div>
        {canManage && <button className="btn p" disabled={tab === 'candidates' && jobs.length === 0} onClick={() => {
          setError('');
          setForm(tab === 'jobs' ? { ...emptyJob, kind: 'job' } : { ...emptyCandidate, job: jobs.find((job) => job.status === 'Open')?._id || jobs[0]?._id || '', kind: 'candidate' });
        }}><Plus size={16} /> {tab === 'jobs' ? 'Add opening' : 'Add candidate'}</button>}
      </div>
      {loadError && <div className="err">{loadError}</div>}
      <div className="grid4">
        <Stat icon={BriefcaseBusiness} color="#2f80ed" label="Open positions" value={openJobs} />
        <Stat icon={Users} color="#9b51e0" label="Candidates" value={candidates.length} />
        <Stat icon={UserRoundSearch} color="#27ae60" label="Interviews" value={candidates.filter((candidate) => candidate.stage === 'Interview').length} />
      </div>
      <div className="tools" style={{ marginBottom: 12 }}>
        <button className={`btn${tab === 'jobs' ? ' p' : ''}`} onClick={() => setTab('jobs')}>Openings ({jobs.length})</button>
        {canManage && <button className={`btn${tab === 'candidates' ? ' p' : ''}`} onClick={() => setTab('candidates')}>Candidates ({candidates.length})</button>}
      </div>
      <Card title={tab === 'jobs' ? 'Job openings' : 'Candidate pipeline'}>
        <div className="tw"><table>
          {tab === 'jobs' ? <>
            <thead><tr><th>Position</th><th>Department</th><th>Location</th><th>Status</th><th>Applicants</th>{canManage && <th></th>}</tr></thead>
            <tbody>
              {jobs.length === 0 && <tr><td colSpan={canManage ? 6 : 5}>No job openings yet. Add an opening to start recruiting.</td></tr>}
              {jobs.map((job) => (
                <tr key={job._id}>
                  <td><b>{job.title}</b>{job.description && <><br /><small>{job.description}</small></>}</td>
                  <td>{job.dept}</td><td>{job.location}</td><td><Pill s={job.status} /></td>
                  <td>{candidates.filter((candidate) => candidate.job?._id === job._id).length}</td>
                  {canManage && <td className="act">
                    <button className="icon-btn" aria-label="Edit job opening" onClick={() => { setError(''); setForm({ ...job, kind: 'job' }); }}><Pencil size={16} color="#2f80ed" /></button>
                    <button className="icon-btn" aria-label="Delete job opening" onClick={() => remove('jobs', job)}><Trash2 size={16} color="#eb5757" /></button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </> : <>
            <thead><tr><th>Candidate</th><th>Email</th><th>Position</th><th>Stage</th>{canManage && <th></th>}</tr></thead>
            <tbody>
              {candidates.length === 0 && <tr><td colSpan={canManage ? 5 : 4}>No candidates yet. Add a candidate to track an application.</td></tr>}
              {candidates.map((candidate) => (
                <tr key={candidate._id}>
                  <td>{candidate.name}</td><td>{candidate.email}</td><td>{candidate.job?.title || 'Removed job'}</td><td><Pill s={candidate.stage} /></td>
                  {canManage && <td className="act">
                    <button className="icon-btn" aria-label="Edit candidate" onClick={() => { setError(''); setForm({ ...candidate, job: candidate.job?._id || '', kind: 'candidate' }); }}><Pencil size={16} color="#2f80ed" /></button>
                    <button className="icon-btn" aria-label="Delete candidate" onClick={() => remove('candidates', candidate)}><Trash2 size={16} color="#eb5757" /></button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </>}
        </table></div>
      </Card>
      {form && <Modal title={form.kind === 'candidate' ? (form._id ? 'Edit candidate' : 'Add candidate') : (form._id ? 'Edit opening' : 'Add opening')} onClose={() => setForm(null)}>
        {form.kind === 'job' ? <>
          <label>Position title</label><input maxLength="120" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          <label>Department</label><input maxLength="80" value={form.dept} onChange={(event) => setForm({ ...form, dept: event.target.value })} />
          <label>Location</label><input maxLength="100" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
          <label>Description</label><input maxLength="2000" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <label>Status</label><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>Open</option><option>On hold</option><option>Closed</option></select>
        </> : <>
          <label>Candidate name</label><input maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <label>Email</label><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <label>Position</label><select value={form.job} onChange={(event) => setForm({ ...form, job: event.target.value })}><option value="">Choose a job opening</option>{jobs.map((job) => <option key={job._id} value={job._id}>{job.title} · {job.dept}</option>)}</select>
          <label>Hiring stage</label><select value={form.stage} onChange={(event) => setForm({ ...form, stage: event.target.value })}>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select>
        </>}
        {error && <div className="err">{error}</div>}
        <div className="modal-f"><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn p" onClick={save}>Save</button></div>
      </Modal>}
    </>
  );
}
