import { useState, useRef, useEffect } from 'react';
import { Folder, Plus, Check, ChevronDown, Sparkles } from 'lucide-react';

export default function ProjectSelect({
  value,
  onChange,
  projects = [],
  onProjectCreated,
  placeholder = 'Select project...',
  employeeId = null,
  style = {}
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const cleanSearch = search.trim();

  // Sort projects: assigned to this employee first, then active, then alphabetical
  const sortedProjects = [...projects].sort((a, b) => {
    if (employeeId) {
      const aAssigned = (a.assignedEmployees || []).some(e => String(e._id || e) === String(employeeId));
      const bAssigned = (b.assignedEmployees || []).some(e => String(e._id || e) === String(employeeId));
      if (aAssigned && !bAssigned) return -1;
      if (!aAssigned && bAssigned) return 1;
    }
    if (a.status === 'Active' && b.status !== 'Active') return -1;
    if (a.status !== 'Active' && b.status === 'Active') return 1;
    return a.name.localeCompare(b.name);
  });

  const filteredProjects = sortedProjects.filter(p =>
    p.name.toLowerCase().includes(cleanSearch.toLowerCase()) ||
    (p.client && p.client.toLowerCase().includes(cleanSearch.toLowerCase()))
  );

  const exactMatch = projects.some(p => p.name.toLowerCase() === cleanSearch.toLowerCase());

  const handleSelect = (proj) => {
    onChange({ id: proj._id, name: proj.name });
    setOpen(false);
    setSearch('');
  };

  const handleCreateNew = () => {
    if (!cleanSearch) return;
    if (onProjectCreated) {
      onProjectCreated(cleanSearch);
    }
    onChange({ id: null, name: cleanSearch });
    setOpen(false);
    setSearch('');
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', minWidth: 170, ...style }}>
      <button
        type="button"
        className="btn"
        onClick={() => setOpen(!open)}
        style={{
          width: '100%',
          justifyContent: 'space-between',
          padding: '8px 10px',
          background: '#fff',
          fontSize: 13,
          borderColor: value ? '#1dbb8d' : '#dfeee9'
        }}
        title={value || placeholder}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <Folder size={14} color={value ? '#1dbb8d' : '#6b7b8a'} />
          <span style={{ color: value ? '#16222e' : '#6b7b8a', fontWeight: value ? 600 : 400 }}>
            {value || placeholder}
          </span>
        </span>
        <ChevronDown size={14} color="#6b7b8a" />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            width: 'max(240px, 100%)',
            maxHeight: 280,
            background: '#fff',
            border: '1px solid #dfeee9',
            borderRadius: 10,
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12)',
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          {/* Search box inside dropdown */}
          <div style={{ padding: '8px', borderBottom: '1px solid #dfeee9', background: '#fcfdfd' }}>
            <input
              autoFocus
              placeholder="Search or enter project name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filteredProjects.length === 1 && filteredProjects[0].name.toLowerCase() === cleanSearch.toLowerCase()) {
                    handleSelect(filteredProjects[0]);
                  } else if (cleanSearch && !exactMatch) {
                    handleCreateNew();
                  } else if (filteredProjects.length > 0) {
                    handleSelect(filteredProjects[0]);
                  }
                }
              }}
              style={{ fontSize: 12, padding: '6px 8px' }}
            />
          </div>

          {/* List of projects */}
          <div style={{ flex: 1, overflowY: 'auto', maxHeight: 180, padding: 4 }}>
            {filteredProjects.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: 12, color: '#6b7b8a', textAlign: 'center' }}>
                No existing project found.
              </div>
            ) : (
              filteredProjects.map((p) => {
                const isSelected = value && (value.toLowerCase() === p.name.toLowerCase());
                const isAssigned = employeeId && (p.assignedEmployees || []).some(e => String(e._id || e) === String(employeeId));

                return (
                  <div
                    key={p._id || p.name}
                    onClick={() => handleSelect(p)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 10px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      fontSize: 13,
                      background: isSelected ? '#e2f6ec' : 'transparent',
                      color: isSelected ? '#118a52' : '#16222e',
                      fontWeight: isSelected ? 600 : 400
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = '#f7f9fc';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.name}
                        </span>
                        {isAssigned && (
                          <span style={{ fontSize: 10, background: '#e6f1ff', color: '#2f80ed', padding: '1px 5px', borderRadius: 4, fontWeight: 600 }}>
                            Assigned
                          </span>
                        )}
                        {p.status === 'Completed' && (
                          <span style={{ fontSize: 10, background: '#f1f5f9', color: '#64748b', padding: '1px 5px', borderRadius: 4 }}>
                            Done
                          </span>
                        )}
                      </div>
                      {p.client && (
                        <small style={{ display: 'block', color: '#6b7b8a', fontSize: 11 }}>
                          Client: {p.client}
                        </small>
                      )}
                    </div>
                    {isSelected && <Check size={14} color="#118a52" />}
                  </div>
                );
              })
            )}
          </div>

          {/* Option to create new project on the fly */}
          {cleanSearch && !exactMatch && (
            <div style={{ padding: 6, borderTop: '1px solid #dfeee9', background: '#f7fbf9' }}>
              <button
                type="button"
                onClick={handleCreateNew}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 10px',
                  borderRadius: 6,
                  border: '1px dashed #1dbb8d',
                  background: '#fff',
                  color: '#1dbb8d',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Plus size={14} /> Add new project "{cleanSearch}"
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

