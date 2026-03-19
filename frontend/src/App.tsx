import React, { useState, useEffect, useMemo } from 'react'
import { Plus, Trash2, Edit2, LogOut, LayoutDashboard, Users, Shield, Briefcase, Map, FileText, KeyRound, BarChart3, PieChart as PieChartIcon, Download, FileSpreadsheet } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { jsPDF } from 'jspdf'
import 'jspdf-autotable'
import polarLogo from './assets/logo_polar.png'

type View = 'login' | 'dashboard' | 'usuarios' | 'cargos' | 'estatus' | 'areas' | 'tipos' | 'incidencias' | 'cambiar-clave' | 'estadisticas'

const COLORS = ['#004691', '#22c55e', '#ef4444', '#eab308', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316']

export default function App() {
  const [view, setView] = useState<View>('login')
  const [user, setUser] = useState<any>(null)
  const [data, setData] = useState<any[]>([])
  const [formData, setFormData] = useState<any>({})
  const [editingId, setEditingId] = useState<number | null>(null)
  const [relatedData, setRelatedData] = useState<any>({})
  const [selectedAreaId, setSelectedAreaId] = useState<string>('')
  
  // Stats filters
  const [dateFilter, setDateFilter] = useState({ start: '', end: '' })
  const [chartType, setChartType] = useState<'bar' | 'pie'>('bar')

  // Seguridad: Redirigir si no es admin e intenta entrar a mantenimiento
  useEffect(() => {
    const maintenanceViews: View[] = ['usuarios', 'cargos', 'estatus', 'areas', 'tipos']
    if (maintenanceViews.includes(view) && user?.cargo !== 'ADMINISTRADOR') {
      setView('dashboard')
    }
  }, [view, user])

  useEffect(() => {
    if (view !== 'login' && view !== 'dashboard' && view !== 'cambiar-clave') {
      fetchData(view)
      fetchRelatedData()
    }
  }, [view])

  const filteredTipos = selectedAreaId 
    ? (relatedData.tipos || []).filter((t: any) => t.area_id.toString() === selectedAreaId)
    : []

  const fetchData = async (currentView: string) => {
    const endpoint = currentView === 'areas' ? 'areas' : 
                     currentView === 'tipos' ? 'tipos-incidencias' : 
                     currentView === 'estadisticas' ? 'incidencias' :
                     currentView
    try {
      const res = await fetch(`/api/${endpoint}`)
      const json = await res.json()
      setData(Array.isArray(json) ? json : [])
    } catch (err) {
      console.error('Error fetching data', err)
    }
  }

  const fetchRelatedData = async () => {
    const endpoints = ['cargos', 'estatus', 'areas', 'tipos-incidencias', 'usuarios']
    const rels: any = {}
    for (const ep of endpoints) {
      try {
        const res = await fetch(`/api/${ep}`)
        const json = await res.json()
        rels[ep === 'tipos-incidencias' ? 'tipos' : ep] = Array.isArray(json) ? json : []
      } catch (e) {
        console.error(`Error fetching ${ep}`, e)
      }
    }
    setRelatedData(rels)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const { cedula, clave } = formData
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cedula, clave })
      })
      const json = await res.json()
      if (json.usuario) {
        setUser(json.usuario)
        setView('dashboard')
        setFormData({})
      } else {
        alert(json.error || 'Error de login')
      }
    } catch (err) {
      alert('Error en el servidor')
    }
  }

  const handleCambiarClave = async (e: React.FormEvent) => {
    e.preventDefault()
    const { cedula, claveActual, claveNueva, claveConfirmar } = formData
    
    if (claveNueva !== claveConfirmar) {
      alert('Las nuevas claves no coinciden')
      return
    }

    try {
      const res = await fetch('/api/cambiar-clave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cedula, claveActual, claveNueva })
      })
      const json = await res.json()
      if (res.ok) {
        alert(json.message)
        setView('login')
        setFormData({})
      } else {
        alert(json.error || 'Error al cambiar la clave')
      }
    } catch (err) {
      alert('Error en el servidor')
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const endpoint = view === 'areas' ? 'areas' : 
                     view === 'tipos' ? 'tipos-incidencias' : 
                     view
    const url = editingId ? `/api/${endpoint}/${editingId}` : `/api/${endpoint}`
    const method = editingId ? 'PUT' : 'POST'

    const dataToSave = (view === 'incidencias' && !editingId) 
      ? { ...formData, usuario_id: user.id } 
      : formData

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSave)
      })
      if (res.ok) {
        setFormData({})
        setEditingId(null)
        fetchData(view)
      }
    } catch (err) {
      console.error('Error saving data', err)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('¿Seguro que desea eliminar este registro?')) return
    const endpoint = view === 'areas' ? 'areas' : 
                     view === 'tipos' ? 'tipos-incidencias' : 
                     view
    try {
      await fetch(`/api/${endpoint}/${id}`, { method: 'DELETE' })
      fetchData(view)
    } catch (err) {
      console.error('Error deleting data', err)
    }
  }

  // --- STATS LOGIC ---
  const filteredData = useMemo(() => {
    if (view !== 'estadisticas') return []
    return data.filter(item => {
      const date = new Date(item.fecha_hora_creacion).toISOString().split('T')[0]
      const afterStart = !dateFilter.start || date >= dateFilter.start
      const beforeEnd = !dateFilter.end || date <= dateFilter.end
      return afterStart && beforeEnd
    })
  }, [data, dateFilter, view])

  const stats = useMemo(() => {
    const byArea: any = {}
    const byTipo: any = {}
    const byMonth: any = {}

    filteredData.forEach(item => {
      // Area
      byArea[item.area] = (byArea[item.area] || 0) + 1
      // Tipo
      byTipo[item.tipo] = (byTipo[item.tipo] || 0) + 1
      // Month
      const month = new Date(item.fecha_hora_creacion).toLocaleString('default', { month: 'short', year: 'numeric' })
      byMonth[month] = (byMonth[month] || 0) + 1
    })

    const format = (obj: any) => Object.entries(obj).map(([name, value]) => ({ name, value }))
    
    return {
      total: filteredData.length,
      byArea: format(byArea).sort((a, b) => b.value - a.value),
      byTipo: format(byTipo).sort((a, b) => b.value - a.value),
      byMonth: Object.entries(byMonth).map(([name, value]) => ({ name, value }))
    }
  }, [filteredData])

  const exportCSV = () => {
    const headers = ['ID', 'FECHA', 'AREA', 'TIPO', 'USUARIO', 'OBSERVACION']
    const rows = filteredData.map(i => [
      i.id, 
      new Date(i.fecha_hora_creacion).toLocaleString(), 
      i.area, 
      i.tipo, 
      i.usuario, 
      i.observacion
    ])
    
    let csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(e => e.join(",")).join("\n")

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `reporte_incidencias_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
  }

  const exportPDF = () => {
    const doc = new jsPDF()
    const title = "REPORTE DE ESTADÍSTICAS - CERVECERÍA POLAR"
    
    doc.setFontSize(16)
    doc.text(title, 14, 20)
    doc.setFontSize(10)
    doc.text(`Generado el: ${new Date().toLocaleString()}`, 14, 30)
    doc.text(`Período: ${dateFilter.start || 'Inicio'} al ${dateFilter.end || 'Hoy'}`, 14, 35)
    doc.text(`Total de Incidencias: ${stats.total}`, 14, 40)

    // Table Areas
    const tableDataAreas = stats.byArea.map(a => [a.name, a.value]);
    (doc as any).autoTable({
      startY: 50,
      head: [['ÁREA DE INCIDENCIA', 'CANTIDAD']],
      body: tableDataAreas,
    })

    // Table Tipos
    const tableDataTipos = stats.byTipo.slice(0, 10).map(t => [t.name, t.value]);
    (doc as any).autoTable({
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['TIPO DE INCIDENCIA', 'CANTIDAD']],
      body: tableDataTipos,
    })

    doc.save(`estadisticas_polar_${new Date().getTime()}.pdf`)
  }

  const APP_TITLE = 'REGISTRO DE INCIDENCIAS DE CERVECERIA POLAR CENTRO LOGÍSTICO SAN MARTÍN'

  const is_admin = user?.cargo === 'ADMINISTRADOR'

  if (view === 'login') {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div className="card" style={{ width: '100%', maxWidth: '450px', textAlign: 'center' }}>
          <img src={polarLogo} alt="Cervecería Polar" style={{ maxWidth: '200px', marginBottom: '1rem' }} />
          <h2 style={{ fontSize: '1.2rem', color: 'var(--primary)', marginBottom: '1.5rem' }}>{APP_TITLE}</h2>
          <form onSubmit={handleLogin} style={{ textAlign: 'left' }}>
            <div className="form-group">
              <label>Cédula</label>
              <input type="text" onChange={e => setFormData({ ...formData, cedula: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Clave</label>
              <input type="password" onChange={e => setFormData({ ...formData, clave: e.target.value })} required />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>Entrar al Sistema</button>
            <div style={{ marginTop: '1.5rem', borderTop: '1px solid #eee', paddingTop: '1rem' }}>
              <button type="button" className="btn" style={{ color: 'var(--primary)', background: 'none', width: '100%', fontSize: '0.9rem' }} onClick={() => { setView('cambiar-clave'); setFormData({}); }}>
                ¿Desea cambiar su clave?
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  if (view === 'cambiar-clave') {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div className="card" style={{ width: '100%', maxWidth: '450px', textAlign: 'center' }}>
          <img src={polarLogo} alt="Cervecería Polar" style={{ maxWidth: '150px', marginBottom: '1rem' }} />
          <h2 style={{ fontSize: '1.2rem', color: 'var(--primary)', marginBottom: '1.5rem' }}>Cambio de Clave</h2>
          <form onSubmit={handleCambiarClave} style={{ textAlign: 'left' }}>
            <div className="form-group">
              <label>Cédula</label>
              <input type="text" value={formData.cedula || ''} onChange={e => setFormData({ ...formData, cedula: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Clave Actual</label>
              <input type="password" value={formData.claveActual || ''} onChange={e => setFormData({ ...formData, claveActual: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Clave Nueva</label>
              <input type="password" value={formData.claveNueva || ''} onChange={e => setFormData({ ...formData, claveNueva: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Confirmar Clave Nueva</label>
              <input type="password" value={formData.claveConfirmar || ''} onChange={e => setFormData({ ...formData, claveConfirmar: e.target.value })} required />
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <button type="submit" className="btn btn-success" style={{ flex: 1 }}>Guardar Nueva Clave</button>
              <button type="button" className="btn btn-danger" style={{ flex: 1 }} onClick={() => { setView('login'); setFormData({}); }}>Cancelar</button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div>
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <img src={polarLogo} alt="Logo" style={{ height: '40px' }} />
          <strong style={{ fontSize: '0.9rem' }}>{APP_TITLE}</strong>
        </div>
        <div className="nav-links">
          <button className="btn btn-primary" onClick={() => setView('dashboard')}>Dashboard</button>
          
          {is_admin && (
            <div className="dropdown">
              <button className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                Mantenimiento <Shield size={16} />
              </button>
              <div className="dropdown-content">
                <button onClick={() => setView('usuarios')}>Usuarios</button>
                <button onClick={() => setView('cargos')}>Cargos</button>
                <button onClick={() => setView('estatus')}>Estatus</button>
                <button onClick={() => setView('areas')}>Áreas de Incidencias</button>
                <button onClick={() => setView('tipos')}>Tipos de Incidencias</button>
              </div>
            </div>
          )}

          <button className="btn btn-primary" onClick={() => setView('incidencias')}>
            Gestión de Incidencias
          </button>

          <button className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} onClick={() => setView('estadisticas')}>
            Estadísticas <BarChart3 size={16} />
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 'bold' }}>{user?.nombres} {user?.apellidos}</div>
            <div style={{ color: '#ccc' }}>{user?.cargo}</div>
          </div>
          <button className="btn btn-danger" onClick={() => setView('login')}><LogOut size={16} /></button>
        </div>
      </nav>

      <div className="container">
        {view === 'dashboard' ? (
          <div className="card">
            <h1>Bienvenido al Sistema de Gestión</h1>
            <p style={{ marginBottom: '2rem' }}>Panel de control principal</p>
            
            <div style={{ display: 'grid', gridTemplateColumns: is_admin ? '1fr 1fr' : '1fr', gap: '2rem' }}>
              <div>
                <h2 style={{ color: 'var(--primary)', borderBottom: '2px solid var(--primary)', paddingBottom: '0.5rem' }}>
                  Gestión de Incidencias
                </h2>
                <div className="grid" style={{ gridTemplateColumns: '1fr', marginTop: '1rem' }}>
                  <div className="card" onClick={() => setView('incidencias')} style={{ cursor: 'pointer', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                    <Plus size={48} color="var(--primary)" />
                    <h3>Registrar Incidencia</h3>
                  </div>
                  <div className="card" onClick={() => setView('estadisticas')} style={{ cursor: 'pointer', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                    <BarChart3 size={48} color="var(--primary)" />
                    <h3>Ver Estadísticas</h3>
                  </div>
                </div>
              </div>

              {is_admin && (
                <div>
                  <h2 style={{ color: 'var(--primary)', borderBottom: '2px solid var(--primary)', paddingBottom: '0.5rem' }}>
                    Mantenimiento de Entidades
                  </h2>
                  <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '1rem' }}>
                    <div className="card" onClick={() => setView('usuarios')} style={{ cursor: 'pointer', textAlign: 'center', padding: '1rem' }}>
                      <Users size={32} /> <p>Usuarios</p>
                    </div>
                    <div className="card" onClick={() => setView('cargos')} style={{ cursor: 'pointer', textAlign: 'center', padding: '1rem' }}>
                      <Briefcase size={32} /> <p>Cargos</p>
                    </div>
                    <div className="card" onClick={() => setView('estatus')} style={{ cursor: 'pointer', textAlign: 'center', padding: '1rem' }}>
                      <Shield size={32} /> <p>Estatus</p>
                    </div>
                    <div className="card" onClick={() => setView('areas')} style={{ cursor: 'pointer', textAlign: 'center', padding: '1rem' }}>
                      <Map size={32} /> <p>Áreas</p>
                    </div>
                    <div className="card" onClick={() => setView('tipos')} style={{ cursor: 'pointer', textAlign: 'center', padding: '1rem' }}>
                      <FileText size={32} /> <p>Tipos</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : view === 'estadisticas' ? (
          <div>
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2 style={{ margin: 0 }}>Panel de Estadísticas</h2>
                <p style={{ margin: 0, color: '#666' }}>Resumen analítico de incidencias</p>
              </div>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'end' }}>
                <div className="form-group">
                  <label style={{ fontSize: '0.8rem' }}>Desde</label>
                  <input type="date" value={dateFilter.start} onChange={e => setDateFilter({ ...dateFilter, start: e.target.value })} />
                </div>
                <div className="form-group">
                  <label style={{ fontSize: '0.8rem' }}>Hasta</label>
                  <input type="date" value={dateFilter.end} onChange={e => setDateFilter({ ...dateFilter, end: e.target.value })} />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-primary" onClick={exportCSV} title="Exportar CSV"><FileSpreadsheet size={20} /></button>
                  <button className="btn btn-danger" onClick={exportPDF} title="Exportar PDF"><Download size={20} /></button>
                </div>
              </div>
            </div>

            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '1.5rem' }}>
              <div className="card" style={{ textAlign: 'center', background: 'var(--primary)', color: 'white' }}>
                <h4 style={{ margin: 0 }}>Total Incidencias</h4>
                <h2 style={{ margin: '0.5rem 0' }}>{stats.total}</h2>
              </div>
              <div className="card" style={{ textAlign: 'center' }}>
                <h4 style={{ margin: 0, color: '#666' }}>Área más Crítica</h4>
                <h2 style={{ margin: '0.5rem 0', color: 'var(--primary)', fontSize: '1.2rem' }}>{stats.byArea[0]?.name || 'N/A'}</h2>
              </div>
              <div className="card" style={{ textAlign: 'center' }}>
                <h4 style={{ margin: 0, color: '#666' }}>Tipo más Frecuente</h4>
                <h2 style={{ margin: '0.5rem 0', color: 'var(--primary)', fontSize: '1.2rem' }}>{stats.byTipo[0]?.name || 'N/A'}</h2>
              </div>
              <div className="card" style={{ textAlign: 'center' }}>
                <h4 style={{ margin: 0, color: '#666' }}>Meses Activos</h4>
                <h2 style={{ margin: '0.5rem 0', color: 'var(--primary)' }}>{stats.byMonth.length}</h2>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', justifyContent: 'center' }}>
              <button className={`btn ${chartType === 'bar' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setChartType('bar')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BarChart3 size={16} /> Barras
              </button>
              <button className={`btn ${chartType === 'pie' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setChartType('pie')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <PieChartIcon size={16} /> Tortas
              </button>
            </div>

            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div className="card" style={{ minHeight: '400px' }}>
                <h3>Incidencias por Área</h3>
                <ResponsiveContainer width="100%" height={350}>
                  {chartType === 'bar' ? (
                    <BarChart data={stats.byArea}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="value" fill="var(--primary)" />
                    </BarChart>
                  ) : (
                    <PieChart>
                      <Pie data={stats.byArea} cx="50%" cy="50%" outerRadius={100} fill="#8884d8" dataKey="value" label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}>
                        {stats.byArea.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  )}
                </ResponsiveContainer>
              </div>

              <div className="card" style={{ minHeight: '400px' }}>
                <h3>Tendencia por Mes</h3>
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={stats.byMonth}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#22c55e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="card" style={{ gridColumn: 'span 2', minHeight: '400px' }}>
                <h3>Top 10 Tipos de Incidencia</h3>
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={stats.byTipo.slice(0, 10)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={150} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#eab308" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>Mantenimiento de {view.toUpperCase()}</h2>
                <button className="btn btn-secondary" onClick={() => setView('dashboard')}>Volver al Dashboard</button>
              </div>
              
              <form onSubmit={handleSave} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', alignItems: 'end' }}>
                {view === 'cargos' || view === 'estatus' || view === 'areas' ? (
                  <>
                    <div className="form-group">
                      <label>Nombre</label>
                      <input value={formData.nombre || ''} onChange={e => setFormData({ ...formData, nombre: e.target.value })} required />
                    </div>
                    <div className="form-group">
                      <label>Descripción</label>
                      <input value={formData.descripcion || ''} onChange={e => setFormData({ ...formData, descripcion: e.target.value })} />
                    </div>
                  </>
                ) : null}

                {view === 'tipos' ? (
                  <>
                    <div className="form-group">
                      <label>Área</label>
                      <select value={formData.area_id || ''} onChange={e => setFormData({ ...formData, area_id: e.target.value })} required>
                        <option value="">Seleccione...</option>
                        {relatedData.areas?.map((a: any) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Nombre</label>
                      <input value={formData.nombre || ''} onChange={e => setFormData({ ...formData, nombre: e.target.value })} required />
                    </div>
                    <div className="form-group">
                      <label>Descripción</label>
                      <input value={formData.descripcion || ''} onChange={e => setFormData({ ...formData, descripcion: e.target.value })} />
                    </div>
                  </>
                ) : null}

                {view === 'usuarios' ? (
                  <>
                    <input placeholder="Cédula" value={formData.cedula || ''} onChange={e => setFormData({ ...formData, cedula: e.target.value })} required />
                    <input placeholder="Nombres" value={formData.nombres || ''} onChange={e => setFormData({ ...formData, nombres: e.target.value })} required />
                    <input placeholder="Apellidos" value={formData.apellidos || ''} onChange={e => setFormData({ ...formData, apellidos: e.target.value })} required />
                    <input placeholder="Correo" value={formData.correo_electronico || ''} onChange={e => setFormData({ ...formData, correo_electronico: e.target.value })} required />
                    <input placeholder="Teléfono" value={formData.telefono || ''} onChange={e => setFormData({ ...formData, telefono: e.target.value })} />
                    <input placeholder="Clave" type="password" onChange={e => setFormData({ ...formData, clave: e.target.value })} required={!editingId} />
                    <select value={formData.cargo_id || ''} onChange={e => setFormData({ ...formData, cargo_id: e.target.value })} required>
                      <option value="">Cargo...</option>
                      {relatedData.cargos?.map((c: any) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                    <select value={formData.estatus_id || ''} onChange={e => setFormData({ ...formData, estatus_id: e.target.value })} required>
                      <option value="">Estatus...</option>
                      {relatedData.estatus?.map((s: any) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                    </select>
                  </>
                ) : null}

                {view === 'incidencias' ? (
                  <>
                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label>1. Seleccione Área de Incidencia</label>
                      <select 
                        value={selectedAreaId} 
                        onChange={e => {
                          setSelectedAreaId(e.target.value);
                          setFormData({ ...formData, tipo_id: '' });
                        }} 
                        required
                      >
                        <option value="">Seleccione un área...</option>
                        {relatedData.areas?.map((a: any) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                      </select>
                    </div>

                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label>2. Seleccione Tipo de Incidencia (Incidencia Específica)</label>
                      <select 
                        size={5} 
                        value={formData.tipo_id || ''} 
                        onChange={e => setFormData({ ...formData, tipo_id: e.target.value })} 
                        required
                        style={{ height: '120px' }}
                      >
                        {filteredTipos.length > 0 ? (
                          filteredTipos.map((t: any) => <option key={t.id} value={t.id}>{t.nombre}</option>)
                        ) : (
                          <option disabled>{selectedAreaId ? 'No hay tipos para esta área' : 'Seleccione primero un área'}</option>
                        )}
                      </select>
                    </div>

                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label>3. Observaciones / Detalles</label>
                      <textarea 
                        value={formData.observacion || ''} 
                        onChange={e => setFormData({ ...formData, observacion: e.target.value })} 
                        placeholder="Describa brevemente la incidencia..."
                        style={{ width: '100%', height: '80px', padding: '0.5rem', borderRadius: '4px', border: '1px solid #ccc' }}
                      />
                    </div>
                  </>
                ) : null}

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-success"><Plus size={16} /> {editingId ? 'Actualizar' : 'Agregar'}</button>
                  {editingId && <button type="button" className="btn btn-secondary" onClick={() => { setEditingId(null); setFormData({}); }}>Cancelar</button>}
                </div>
              </form>
            </div>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    {data.length > 0 && Object.keys(data[0]).filter(k => k !== 'clave' && k !== 'cargo_id' && k !== 'estatus_id').map(key => (
                      <th key={key}>{key.toUpperCase()}</th>
                    ))}
                    <th>ACCIONES</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((item: any) => (
                    <tr key={item.id}>
                      {Object.keys(item).filter(k => k !== 'clave' && k !== 'cargo_id' && k !== 'estatus_id').map(key => (
                        <td key={key}>{item[key]}</td>
                      ))}
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn btn-primary" onClick={() => { setEditingId(item.id); setFormData(item); }}><Edit2 size={16} /></button>
                          <button className="btn btn-danger" onClick={() => handleDelete(item.id)}><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
