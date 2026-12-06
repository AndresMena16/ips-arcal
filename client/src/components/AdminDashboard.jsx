import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Building2, Stethoscope, Users, Calendar, Settings, Plus,
  Edit2, Trash2, Check, X, FileDown, Activity, RefreshCw, AlertCircle,
  UserCheck, ShieldAlert, Lock, KeyRound, CheckCircle2,
  FileSpreadsheet, Download, Copy, Crown, Clock, Coffee, Sliders, Filter,
  Search, User, BookOpen, Video, Image as ImageIcon, MessageSquare, Send, Eye, FileText,
  Paperclip, ExternalLink, Mail, Layers, Globe, Smartphone, Monitor, TrendingUp, BarChart2
} from 'lucide-react';
import { api } from '../services/api';
import { generarComprobantePDF } from '../utils/pdfGenerator';
import { exportarCitasAExcel, calcularHoraFin } from '../utils/excelExporter';

export default function AdminDashboard({ usuarioActual, onOpenLogin, onSedesChange }) {
  const isSuperAdmin = usuarioActual?.rol === 'superadmin';
  const [subTab, setSubTab] = useState('citas'); // 'sedes' | 'especialidades' | 'medicos' | 'agentes' | 'citas' | 'metricas'
  const [loading, setLoading] = useState(false);
  const [metricas, setMetricas] = useState(null);

  // Datos
  const [sedes, setSedes] = useState([]);
  const [departamentos, setDepartamentos] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [citas, setCitas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  const obtenerDepsEsp = (esp) => {
    if (!esp) return [];
    if (Array.isArray(esp.departamentos)) {
      return [...new Set(esp.departamentos.map(d => String(d || '').trim()).filter(Boolean))];
    }
    const dep = String(esp.departamento || '').trim();
    return dep ? [dep] : [];
  };

  // Datos del Portal Web (Alimentados por Admin y Super Admin)
  const [datosCuriosos, setDatosCuriosos] = useState([]);
  const [galeriaItems, setGaleriaItems] = useState([]);
  const [pqrsList, setPqrsList] = useState([]);

  // Modales y Formularios del Portal Web
  const [modalCuriosoAbierto, setModalCuriosoAbierto] = useState(false);
  const [curiosoEnEdicion, setCuriosoEnEdicion] = useState(null);
  const [formCurioso, setFormCurioso] = useState({
    titulo: '',
    descripcion: '',
    categoria: 'Protección Radiológica',
    tipoMedia: 'video',
    urlMedia: '',
    fuente: 'Comité Científico IPS ARCAL',
    destacado: true,
    activo: true
  });

  const [modalGaleriaAbierto, setModalGaleriaAbierto] = useState(false);
  const [galeriaEnEdicion, setGaleriaEnEdicion] = useState(null);
  const [formGaleria, setFormGaleria] = useState({
    titulo: '',
    descripcion: '',
    categoria: 'Equipos de Alta Tecnología',
    tipoMedia: 'imagen',
    urlMedia: '',
    duracion: '',
    activo: true
  });

  const [modalResponderPqrsAbierto, setModalResponderPqrsAbierto] = useState(false);
  const [pqrsEnGestion, setPqrsEnGestion] = useState(null);
  const [guardandoRespuestaPqrs, setGuardandoRespuestaPqrs] = useState(false);
  const [formResponderPqrs, setFormResponderPqrs] = useState({
    estado: 'Respondido',
    respuestaOficial: '',
    atendidoPor: usuarioActual?.nombre || 'Dirección de Calidad',
    notificarEmail: true
  });

  const [filtroEstadoPqrs, setFiltroEstadoPqrs] = useState('todos');
  const [busquedaPqrsAdmin, setBusquedaPqrsAdmin] = useState('');

  // Modales y Edición
  const [modalSedeAbierto, setModalSedeAbierto] = useState(false);
  const [sedeEnEdicion, setSedeEnEdicion] = useState(null);
  const [formSede, setFormSede] = useState({
    nombre: '',
    codigo: '',
    ciudad: 'Medellín, Antioquia',
    direccion: '',
    telefono: '',
    whatsapp: '',
    email: '',
    horarioAtencion: 'Lunes a Viernes: 7:00 AM - 5:00 PM',
    consultorios: 4,
    descripcionWeb: '',
    colorPortal: '#36B0C1',
    mostrarEnWeb: true,
    especialidadesHabilitadas: []
  });

  // Modales y Edición de Médicos
  const [modalMedicoAbierto, setModalMedicoAbierto] = useState(false);
  const [medicoEnEdicion, setMedicoEnEdicion] = useState(null);
  const departamentosUnicos = useMemo(() => {
    const nombres = new Set();
    departamentos.forEach(d => {
      if (d?.nombre && d.activo !== false) nombres.add(d.nombre);
    });
    especialidades.forEach(e => {
      obtenerDepsEsp(e).forEach(dep => nombres.add(dep));
    });
    return [...nombres].sort((a, b) => a.localeCompare(b, 'es'));
  }, [departamentos, especialidades]);

  const [formMedico, setFormMedico] = useState({
    nombre: '',
    registroMedico: '',
    departamento: 'Medicina General',
    especialidadId: '',
    sedeId: '',
    consultorio: 'Consultorio 101',
    diasAtencion: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
    horaInicio: '08:00',
    horaFin: '17:00',
    duracionCitaMinutos: 30, // 30 min por defecto
    pausas: []
  });

  // Modal dedicado para configuración de tiempos y pausas médicas (Super Admin)
  const [modalPausasAbierto, setModalPausasAbierto] = useState(false);
  const [medicoParaPausas, setMedicoParaPausas] = useState(null);
  const [formPausas, setFormPausas] = useState({
    duracionCitaMinutos: 30,
    pausas: []
  });
  const [nuevaPausa, setNuevaPausa] = useState({
    horaInicio: '09:00',
    horaFin: '09:30',
    motivo: 'Descanso y pausa activa'
  });

  // Modales y Edición de Usuarios (Administradores y Agentes)
  const [modalUsuarioAbierto, setModalUsuarioAbierto] = useState(false);
  const [usuarioEnEdicion, setUsuarioEnEdicion] = useState(null);
  const [filtroRolUsuario, setFiltroRolUsuario] = useState('todos'); // 'todos' | 'admin' | 'agente' | 'superadmin'
  const [formUsuario, setFormUsuario] = useState({
    nombre: '',
    username: '',
    email: '',
    password: '',
    cargo: 'Agente de Admisiones y Recepción',
    rol: 'agente',
    sedesAsignadas: [],
    activo: true
  });

  // Modales y Edición Completa de Especialidades y Departamentos
  const [vistaEspTab, setVistaEspTab] = useState('departamentos'); // 'departamentos' | 'servicios'
  const [busquedaDeptoTexto, setBusquedaDeptoTexto] = useState('');
  const [modalDepartamentoAbierto, setModalDepartamentoAbierto] = useState(false);
  const [departamentoEnEdicion, setDepartamentoEnEdicion] = useState(null);
  const [guardandoDepartamento, setGuardandoDepartamento] = useState(false);
  const [busquedaServicioDepto, setBusquedaServicioDepto] = useState('');
  const [filtroServicioDepto, setFiltroServicioDepto] = useState('todos'); // 'todos' | 'inscritos' | 'disponibles' | 'sin_departamento'
  const [formDepartamento, setFormDepartamento] = useState({
    nombre: '',
    activo: true,
    serviciosIds: [],
    moverServicios: false
  });

  const [modalEspecialidadAbierto, setModalEspecialidadAbierto] = useState(false);
  const [especialidadEnEdicion, setEspecialidadEnEdicion] = useState(null);
  const [filtroDepartamentoEsp, setFiltroDepartamentoEsp] = useState('todos');
  const [busquedaEspecialidadTexto, setBusquedaEspecialidadTexto] = useState('');
  const [formEspecialidad, setFormEspecialidad] = useState({
    nombre: '',
    codigo: '',
    departamento: 'Medicina General',
    departamentos: ['Medicina General'],
    duracionMinutos: 30,
    descripcion: '',
    icono: 'Stethoscope',
    esConsulta: true,
    activa: true,
    recomendaciones: ''
  });

  // Filtros Avanzados de Citas & Agenda Especialista (Info Salud)
  const [filtroFechaTipo, setFiltroFechaTipo] = useState('todas'); // 'todas' | 'hoy' | 'manana' | 'semana' | 'especifica'
  const [fechaFiltro, setFechaFiltro] = useState(() => new Date().toISOString().split('T')[0]);
  const [filtroMedico, setFiltroMedico] = useState('');
  const [busquedaMedicoTexto, setBusquedaMedicoTexto] = useState('');
  const [mostrarDropdownMedicos, setMostrarDropdownMedicos] = useState(false);
  const [filtroEspecialidadCitas, setFiltroEspecialidadCitas] = useState('');
  const doctorSearchRef = useRef(null);

  const [filtroSede, setFiltroSede] = useState('');
  const [filtroCanal, setFiltroCanal] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [busquedaDoc, setBusquedaDoc] = useState('');
  const [vistaModoCitas, setVistaModoCitas] = useState('agenda'); // 'agenda' | 'tabla'
  const [copiadoExitoso, setCopiadoExitoso] = useState(false);

  useEffect(() => {
    function handleClickOutside(event) {
      if (doctorSearchRef.current && !doctorSearchRef.current.contains(event.target)) {
        setMostrarDropdownMedicos(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    cargarTodo();
  }, []);

  async function cargarTodo() {
    try {
      setLoading(true);
      const [sedesRes, depsRes, espRes, medRes, metricasRes, citasRes, usuariosRes, curiososRes, galeriaRes, pqrsRes] = await Promise.all([
        api.getSedes(),
        api.getDepartamentos().catch(() => ({ data: [] })),
        api.getEspecialidades(),
        api.getMedicos(),
        api.getMetricas(),
        api.getCitas(),
        api.getUsuarios(),
        api.getDatosCuriosos(true).catch(() => ({ data: [] })),
        api.getGaleria(true).catch(() => ({ data: [] })),
        api.getPqrs().catch(() => ({ data: [] }))
      ]);
      const espsData = espRes.data || [];
      const medsData = medRes.data || [];
      const depsApi = (depsRes.data || []).filter(d => d && typeof d === 'object' && typeof d.nombre === 'string' && d.nombre.trim());

      // Garantizar que siempre se muestren todos los departamentos existentes en especialidades y médicos
      const mapaDeps = new Map();
      depsApi.forEach(d => mapaDeps.set(d.nombre.trim().toLowerCase(), d));
      espsData.forEach(esp => {
        obtenerDepsEsp(esp).forEach(nom => {
          const k = nom.toLowerCase();
          if (!mapaDeps.has(k)) {
            mapaDeps.set(k, { id: `dep-local-${k}`, nombre: nom, activo: true, esLocalFallback: true });
          }
        });
      });
      medsData.forEach(med => {
        const nom = String(med.departamento || '').trim();
        if (nom && !mapaDeps.has(nom.toLowerCase())) {
          mapaDeps.set(nom.toLowerCase(), { id: `dep-local-${nom.toLowerCase()}`, nombre: nom, activo: true, esLocalFallback: true });
        }
      });
      const depsFinal = Array.from(mapaDeps.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

      setSedes(sedesRes.data || []);
      setDepartamentos(depsFinal);
      setEspecialidades(espsData);
      setMedicos(medsData);
      setMetricas(metricasRes.data || null);
      setCitas(citasRes.data || []);
      setUsuarios(usuariosRes.data || []);
      setDatosCuriosos(curiososRes.data || []);
      setGaleriaItems(galeriaRes.data || []);
      setPqrsList(pqrsRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // GESTIÓN PORTAL WEB: DATOS CURIOSOS
  // ==========================================
  function abrirModalNuevoCurioso() {
    setCuriosoEnEdicion(null);
    setFormCurioso({
      titulo: '',
      descripcion: '',
      categoria: 'Protección Radiológica',
      tipoMedia: 'video',
      urlMedia: '',
      fuente: 'Comité Científico IPS ARCAL',
      destacado: true,
      activo: true
    });
    setModalCuriosoAbierto(true);
  }

  function abrirModalEditarCurioso(item) {
    setCuriosoEnEdicion(item);
    setFormCurioso({
      titulo: item.titulo,
      descripcion: item.descripcion,
      categoria: item.categoria || 'Protección Radiológica',
      tipoMedia: item.tipoMedia || 'video',
      urlMedia: item.urlMedia || '',
      fuente: item.fuente || 'Comité Científico IPS ARCAL',
      destacado: Boolean(item.destacado),
      activo: item.activo !== false
    });
    setModalCuriosoAbierto(true);
  }

  async function guardarCurioso(e) {
    e.preventDefault();
    try {
      if (curiosoEnEdicion) {
        await api.updateDatoCurioso(curiosoEnEdicion.id, formCurioso);
      } else {
        await api.createDatoCurioso(formCurioso);
      }
      setModalCuriosoAbierto(false);
      cargarTodo();
    } catch (err) {
      alert('Error al guardar dato curioso: ' + err.message);
    }
  }

  async function eliminarCurioso(item) {
    if (!window.confirm(`¿Está seguro de eliminar el dato curioso "${item.titulo}"?`)) return;
    try {
      await api.deleteDatoCurioso(item.id);
      cargarTodo();
    } catch (err) {
      alert('Error al eliminar dato curioso: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN PORTAL WEB: GALERÍA MULTIMEDIA
  // ==========================================
  function abrirModalNuevaGaleria() {
    setGaleriaEnEdicion(null);
    setFormGaleria({
      titulo: '',
      descripcion: '',
      categoria: 'Equipos de Alta Tecnología',
      tipoMedia: 'imagen',
      urlMedia: '',
      duracion: '',
      activo: true
    });
    setModalGaleriaAbierto(true);
  }

  function abrirModalEditarGaleria(item) {
    setGaleriaEnEdicion(item);
    setFormGaleria({
      titulo: item.titulo,
      descripcion: item.descripcion || '',
      categoria: item.categoria || 'Equipos de Alta Tecnología',
      tipoMedia: item.tipoMedia || 'imagen',
      urlMedia: item.urlMedia || '',
      duracion: item.duracion || '',
      activo: item.activo !== false
    });
    setModalGaleriaAbierto(true);
  }

  async function guardarGaleria(e) {
    e.preventDefault();
    try {
      if (galeriaEnEdicion) {
        await api.updateGaleriaItem(galeriaEnEdicion.id, formGaleria);
      } else {
        await api.createGaleriaItem(formGaleria);
      }
      setModalGaleriaAbierto(false);
      cargarTodo();
    } catch (err) {
      alert('Error al guardar elemento de galería: ' + err.message);
    }
  }

  async function eliminarGaleria(item) {
    if (!window.confirm(`¿Está seguro de eliminar "${item.titulo}" de la galería?`)) return;
    try {
      await api.deleteGaleriaItem(item.id);
      cargarTodo();
    } catch (err) {
      alert('Error al eliminar elemento: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN PORTAL WEB: BANDEJA DE PQRS
  // ==========================================
  function formatearTamanoBytes(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function abrirModalResponderPqrs(pqrs) {
    setPqrsEnGestion(pqrs);
    setFormResponderPqrs({
      estado: pqrs.estado === 'Radicado' ? 'Respondido' : pqrs.estado,
      respuestaOficial: pqrs.respuestaOficial || '',
      atendidoPor: usuarioActual?.nombre || 'Dirección de Calidad y Auditoría',
      notificarEmail: Boolean(pqrs.email && pqrs.email.includes('@'))
    });
    setModalResponderPqrsAbierto(true);
  }

  async function guardarRespuestaPqrs(e) {
    e.preventDefault();
    if (!pqrsEnGestion) return;
    try {
      setGuardandoRespuestaPqrs(true);
      const res = await api.responderPqrs(pqrsEnGestion.id, formResponderPqrs);
      setModalResponderPqrsAbierto(false);
      cargarTodo();

      if (res.notificacionEmail?.sent) {
        alert(`Respuesta oficial registrada correctamente. Se envió notificación por correo electrónico a ${pqrsEnGestion.email} con las instrucciones de consulta.`);
      } else if (res.notificacionEmail && res.notificacionEmail.simulado) {
        alert(`Respuesta oficial registrada. Notificación por correo simulada correctamente para ${pqrsEnGestion.email}.`);
      } else {
        alert(`Respuesta oficial registrada exitosamente para el radicado ${pqrsEnGestion.radicado}.`);
      }
    } catch (err) {
      alert('Error al guardar respuesta de PQRS: ' + err.message);
    } finally {
      setGuardandoRespuestaPqrs(false);
    }
  }

  async function eliminarPqrs(pqrs) {
    if (!window.confirm(`¿Está seguro de eliminar el registro de PQRS ${pqrs.radicado}?`)) return;
    try {
      await api.deletePqrs(pqrs.id);
      cargarTodo();
    } catch (err) {
      alert('Error al eliminar PQRS: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN DE SEDES
  // ==========================================
  function abrirModalNuevaSede() {
    setSedeEnEdicion(null);
    setFormSede({
      nombre: '',
      codigo: '',
      ciudad: 'Medellín, Antioquia',
      direccion: '',
      telefono: '',
      whatsapp: '',
      email: '',
      horarioAtencion: 'Lunes a Viernes: 7:00 AM - 5:00 PM | Sábados: 8:00 AM - 1:00 PM',
      consultorios: 4,
      descripcionWeb: '',
      colorPortal: '#36B0C1',
      mostrarEnWeb: true,
      especialidadesHabilitadas: []
    });
    setModalSedeAbierto(true);
  }

  function abrirModalEditarSede(sede) {
    setSedeEnEdicion(sede);
    const emailLimpio = sede.email && !sede.email.includes('[') ? sede.email : '';
    setFormSede({
      nombre: sede.nombre || '',
      codigo: sede.codigo || '',
      ciudad: sede.ciudad || '',
      direccion: sede.direccion || '',
      telefono: sede.telefono || '',
      whatsapp: sede.whatsapp || '',
      email: emailLimpio,
      horarioAtencion: sede.horarioAtencion || '',
      consultorios: sede.consultorios || 4,
      descripcionWeb: sede.descripcionWeb || '',
      colorPortal: sede.colorPortal || '#36B0C1',
      mostrarEnWeb: sede.mostrarEnWeb !== false,
      especialidadesHabilitadas: sede.especialidadesHabilitadas || []
    });
    setModalSedeAbierto(true);
  }

  async function guardarSede(e) {
    e.preventDefault();
    try {
      if (sedeEnEdicion) {
        await api.updateSede(sedeEnEdicion.id, formSede);
      } else {
        await api.createSede(formSede);
      }
      setModalSedeAbierto(false);
      await cargarTodo();
      if (onSedesChange) onSedesChange();
    } catch (err) {
      alert('Error al guardar la sede: ' + err.message);
    }
  }

  async function toggleEstadoSede(sede) {
    try {
      await api.updateSede(sede.id, { activa: !sede.activa });
      await cargarTodo();
      if (onSedesChange) onSedesChange();
    } catch (err) {
      alert('Error al cambiar estado de la sede: ' + err.message);
    }
  }

  async function eliminarSedePermanente(sede) {
    if (!window.confirm(`¿Está seguro de eliminar definitivamente la sede "${sede.nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await api.deleteSede(sede.id, true);
      await cargarTodo();
      if (onSedesChange) onSedesChange();
    } catch (err) {
      alert('No se pudo eliminar la sede: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN DE MÉDICOS Y HORARIOS / PAUSAS
  // ==========================================
  function abrirModalNuevoMedico() {
    setMedicoEnEdicion(null);
    const deptInicial = departamentosUnicos[0] || 'Medicina General';
    setFormMedico({
      nombre: '',
      registroMedico: '',
      departamento: deptInicial,
      especialidadId: '',
      sedeId: sedes.length > 0 ? sedes[0].id : '',
      consultorio: 'Cons. 101',
      diasAtencion: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
      horaInicio: '08:00',
      horaFin: '17:00',
      duracionCitaMinutos: 30, // 30 min por defecto
      pausas: []
    });
    setModalMedicoAbierto(true);
  }

  function abrirModalEditarMedico(medico) {
    setMedicoEnEdicion(medico);
    setFormMedico({
      nombre: medico.nombre,
      registroMedico: medico.registroMedico,
      departamento: medico.departamento || medico.especialidadNombre || (departamentosUnicos[0] || 'Medicina General'),
      especialidadId: medico.especialidadId || '',
      sedeId: medico.sedeId,
      consultorio: medico.consultorio,
      diasAtencion: medico.diasAtencion || ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"],
      horaInicio: medico.horaInicio || '08:00',
      horaFin: medico.horaFin || '17:00',
      duracionCitaMinutos: medico.duracionCitaMinutos || 30,
      pausas: Array.isArray(medico.pausas) ? [...medico.pausas] : []
    });
    setModalMedicoAbierto(true);
  }

  // Modal dedicado de tiempos de cita y pausas (Exclusivo Super Admin)
  function abrirModalConfigurarPausas(medico) {
    setMedicoParaPausas(medico);
    setFormPausas({
      duracionCitaMinutos: parseInt(medico.duracionCitaMinutos, 10) || 30,
      pausas: Array.isArray(medico.pausas) ? [...medico.pausas] : []
    });
    setNuevaPausa({
      horaInicio: '09:00',
      horaFin: '09:30',
      motivo: 'Descanso y pausa activa'
    });
    setModalPausasAbierto(true);
  }

  function agregarPausaAlMedico() {
    if (!nuevaPausa.horaInicio || !nuevaPausa.horaFin) {
      alert('Por favor elija la hora de inicio y hora de fin de la pausa.');
      return;
    }
    if (nuevaPausa.horaInicio >= nuevaPausa.horaFin) {
      alert('La hora de inicio de la pausa debe ser anterior a la hora de fin.');
      return;
    }

    const pausaItem = {
      id: `pause-${Date.now()}`,
      horaInicio: nuevaPausa.horaInicio,
      horaFin: nuevaPausa.horaFin,
      motivo: nuevaPausa.motivo.trim() || 'Descanso programado'
    };

    setFormPausas(prev => ({
      ...prev,
      pausas: [...prev.pausas, pausaItem]
    }));
  }

  function eliminarPausaDelMedico(pausaId) {
    setFormPausas(prev => ({
      ...prev,
      pausas: prev.pausas.filter(p => p.id !== pausaId)
    }));
  }

  async function guardarConfiguracionPausas(e) {
    e.preventDefault();
    if (!medicoParaPausas) return;
    try {
      await api.updateMedico(medicoParaPausas.id, {
        duracionCitaMinutos: parseInt(formPausas.duracionCitaMinutos, 10) || 30,
        pausas: formPausas.pausas
      });
      setModalPausasAbierto(false);
      await cargarTodo();
      alert(`Configuración guardada para Dr(a). ${medicoParaPausas.nombre}:\n• Duración de cita: ${formPausas.duracionCitaMinutos} min\n• Pausas programadas: ${formPausas.pausas.length}`);
    } catch (err) {
      alert('Error al guardar configuración: ' + err.message);
    }
  }

  async function guardarMedico(e) {
    e.preventDefault();
    if (!formMedico.nombre || !formMedico.departamento || !formMedico.sedeId) {
      alert('Por favor complete el nombre, Departamento Clínico (REPS) y sede del profesional.');
      return;
    }
    try {
      if (medicoEnEdicion) {
        await api.updateMedico(medicoEnEdicion.id, formMedico);
      } else {
        await api.createMedico(formMedico);
      }
      setModalMedicoAbierto(false);
      cargarTodo();
    } catch (err) {
      alert('Error al guardar médico: ' + err.message);
    }
  }

  async function toggleEstadoMedico(medico) {
    try {
      await api.deleteMedico(medico.id);
      cargarTodo();
    } catch (err) {
      alert('Error al cambiar estado del médico: ' + err.message);
    }
  }

  async function eliminarMedicoDefinitivo(medico) {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar permanentemente al Dr(a). ${medico.nombre}? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await api.deleteMedico(medico.id, true);
      cargarTodo();
    } catch (err) {
      alert('Error al eliminar médico: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN DE DEPARTAMENTOS & SERVICIOS INSCRITOS
  // ==========================================
  function abrirModalNuevoDepartamento() {
    setDepartamentoEnEdicion(null);
    setBusquedaServicioDepto('');
    setFiltroServicioDepto('todos');
    setFormDepartamento({
      nombre: '',
      activo: true,
      serviciosIds: [],
      moverServicios: false
    });
    setModalDepartamentoAbierto(true);
  }

  function abrirModalGestionarDepartamento(depto) {
    setDepartamentoEnEdicion(depto);
    setBusquedaServicioDepto('');
    setFiltroServicioDepto('todos');
    const idsInscritos = especialidades
      .filter(esp => obtenerDepsEsp(esp).includes(depto.nombre))
      .map(esp => esp.id);
    setFormDepartamento({
      nombre: depto.nombre || '',
      activo: depto.activo !== false,
      serviciosIds: idsInscritos,
      moverServicios: false
    });
    setModalDepartamentoAbierto(true);
  }

  function toggleServicioEnDepartamento(espId) {
    setFormDepartamento(prev => {
      const existe = prev.serviciosIds.includes(espId);
      return {
        ...prev,
        serviciosIds: existe
          ? prev.serviciosIds.filter(id => id !== espId)
          : [...prev.serviciosIds, espId]
      };
    });
  }

  async function guardarDepartamento(e) {
    if (e && e.preventDefault) e.preventDefault();
    const nombreLimpio = (formDepartamento.nombre || '').trim();
    if (!nombreLimpio) {
      alert('El nombre del departamento es obligatorio.');
      return;
    }

    try {
      setGuardandoDepartamento(true);
      const payload = {
        nombre: nombreLimpio,
        activo: formDepartamento.activo !== false,
        serviciosIds: formDepartamento.serviciosIds,
        moverServicios: formDepartamento.moverServicios === true
      };

      if (departamentoEnEdicion) {
        await api.updateDepartamento(departamentoEnEdicion.id, payload);
      } else {
        await api.createDepartamento(payload);
      }

      setModalDepartamentoAbierto(false);
      setDepartamentoEnEdicion(null);
      await cargarTodo();
    } catch (err) {
      alert('Error al guardar el departamento: ' + err.message);
    } finally {
      setGuardandoDepartamento(false);
    }
  }

  async function quitarServicioRapidoDeDepartamento(nombreDepartamento, esp) {
    const depsActuales = obtenerDepsEsp(esp);
    const depsNuevos = depsActuales.filter(d => d !== nombreDepartamento);
    try {
      await api.updateEspecialidad(esp.id, {
        departamentos: depsNuevos,
        departamento: depsNuevos[0] || ''
      });
      await cargarTodo();
    } catch (err) {
      alert('Error al quitar el servicio del departamento: ' + err.message);
    }
  }

  async function toggleEstadoDepartamento(depto) {
    try {
      await api.updateDepartamento(depto.id, { activo: depto.activo === false ? true : false });
      await cargarTodo();
    } catch (err) {
      alert('Error al cambiar estado del departamento: ' + err.message);
    }
  }

  async function eliminarDepartamento(depto) {
    if (!window.confirm(`¿Desea eliminar el departamento "${depto.nombre}"? Sus servicios permanecerán en el catálogo como "Sin departamento" para reasignarlos luego.`)) {
      return;
    }
    try {
      await api.deleteDepartamento(depto.id);
      if (filtroDepartamentoEsp === depto.nombre) {
        setFiltroDepartamentoEsp('todos');
      }
      await cargarTodo();
    } catch (err) {
      alert('No se pudo eliminar el departamento: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN DE ESPECIALIDADES & PROCEDIMIENTOS (CRUD)
  // ==========================================
  function abrirModalNuevaEspecialidad() {
    setEspecialidadEnEdicion(null);
    const depInicial = (filtroDepartamentoEsp !== 'todos' && filtroDepartamentoEsp !== '__sin_departamento__')
      ? filtroDepartamentoEsp
      : (departamentosUnicos[0] || 'Medicina General');
    setFormEspecialidad({
      nombre: '',
      codigo: '',
      departamento: depInicial,
      departamentos: depInicial ? [depInicial] : [],
      duracionMinutos: 30,
      descripcion: '',
      icono: 'Stethoscope',
      esConsulta: true,
      activa: true,
      recomendaciones: ''
    });
    setModalEspecialidadAbierto(true);
  }

  function abrirModalEditarEspecialidad(esp) {
    setEspecialidadEnEdicion(esp);
    const deps = obtenerDepsEsp(esp);
    setFormEspecialidad({
      nombre: esp.nombre || '',
      codigo: esp.codigo || '',
      departamento: deps[0] || '',
      departamentos: deps,
      duracionMinutos: esp.duracionMinutos || 30,
      descripcion: esp.descripcion || '',
      icono: esp.icono || (esp.esConsulta !== false ? 'Stethoscope' : 'Activity'),
      esConsulta: esp.esConsulta !== false,
      activa: esp.activa !== false,
      recomendaciones: Array.isArray(esp.recomendaciones) ? esp.recomendaciones.join('\n') : (esp.recomendaciones || '')
    });
    setModalEspecialidadAbierto(true);
  }

  function toggleDepartamentoEnEspecialidad(depNombre) {
    setFormEspecialidad(prev => {
      const actuales = Array.isArray(prev.departamentos) ? prev.departamentos : [];
      const nuevos = actuales.includes(depNombre)
        ? actuales.filter(d => d !== depNombre)
        : [...actuales, depNombre];
      return {
        ...prev,
        departamentos: nuevos,
        departamento: nuevos[0] || ''
      };
    });
  }

  async function guardarEspecialidad(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!formEspecialidad.nombre || !formEspecialidad.nombre.trim()) {
      alert('El nombre de la especialidad o procedimiento es obligatorio.');
      return;
    }

    try {
      const arrayRecs = (formEspecialidad.recomendaciones || '')
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean);

      const depsSeleccionados = Array.isArray(formEspecialidad.departamentos)
        ? [...new Set(formEspecialidad.departamentos.map(d => String(d || '').trim()).filter(Boolean))]
        : ((formEspecialidad.departamento || '').trim() ? [(formEspecialidad.departamento || '').trim()] : []);

      const payload = {
        ...formEspecialidad,
        nombre: formEspecialidad.nombre.trim(),
        codigo: (formEspecialidad.codigo || '').trim(),
        departamentos: depsSeleccionados,
        departamento: depsSeleccionados[0] || '',
        duracionMinutos: parseInt(formEspecialidad.duracionMinutos, 10) || 30,
        recomendaciones: arrayRecs
      };

      if (especialidadEnEdicion) {
        await api.updateEspecialidad(especialidadEnEdicion.id, payload);
      } else {
        await api.createEspecialidad(payload);
      }

      setModalEspecialidadAbierto(false);
      setEspecialidadEnEdicion(null);
      await cargarTodo();
    } catch (err) {
      alert('Error al guardar especialidad: ' + err.message);
    }
  }

  async function eliminarEspecialidad(esp) {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar permanentemente la especialidad "${esp.nombre}" (${esp.codigo})? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await api.deleteEspecialidad(esp.id);
      await cargarTodo();
    } catch (err) {
      alert('Error al eliminar especialidad: ' + err.message);
    }
  }

  async function toggleEstadoEspecialidad(esp) {
    try {
      await api.updateEspecialidad(esp.id, { activa: esp.activa === false ? true : false });
      await cargarTodo();
    } catch (err) {
      alert('Error al cambiar estado de la especialidad: ' + err.message);
    }
  }

  // ==========================================
  // GESTIÓN DE USUARIOS (ADMINISTRADORES Y AGENTES)
  // ==========================================
  function abrirModalNuevoAgente(rolInicial = 'agente') {
    setUsuarioEnEdicion(null);
    setFormUsuario({
      nombre: '',
      username: '',
      email: '',
      password: '',
      cargo: rolInicial === 'admin' ? 'Administrador de Sede' : 'Agente de Admisiones y Recepción',
      rol: rolInicial,
      sedesAsignadas: sedes.length > 0 ? [sedes[0].id] : [],
      activo: true
    });
    setModalUsuarioAbierto(true);
  }

  function abrirModalEditarAgente(agente) {
    setUsuarioEnEdicion(agente);
    setFormUsuario({
      nombre: agente.nombre,
      username: agente.username,
      email: agente.email || '',
      password: '', // si se deja vacío, no se modifica la clave
      cargo: agente.cargo || '',
      rol: agente.rol || 'agente',
      sedesAsignadas: agente.sedesAsignadas || [],
      activo: agente.activo !== false
    });
    setModalUsuarioAbierto(true);
  }

  async function guardarAgente(e) {
    e.preventDefault();
    try {
      if (usuarioEnEdicion) {
        await api.updateUsuario(usuarioEnEdicion.id, formUsuario);
      } else {
        await api.createUsuario(formUsuario);
      }
      setModalUsuarioAbierto(false);
      cargarTodo();
    } catch (err) {
      alert('Error al guardar usuario: ' + err.message);
    }
  }

  async function toggleEstadoAgente(agente) {
    try {
      await api.toggleEstadoUsuario(agente.id);
      cargarTodo();
    } catch (err) {
      alert('Error al cambiar estado: ' + err.message);
    }
  }

  async function eliminarAgente(agente) {
    if (!window.confirm(`¿Está seguro de eliminar al usuario ${agente.nombre} (@${agente.username}) [${agente.rol.toUpperCase()}]?`)) {
      return;
    }
    try {
      await api.deleteUsuario(agente.id);
      cargarTodo();
    } catch (err) {
      alert('Error al eliminar usuario: ' + err.message);
    }
  }

  // ==========================================
  // FILTRADO AVANZADO DE CITAS (POR DÍAS Y ESPECIALISTA)
  // ==========================================
  const hoyStr = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  // Lista de médicos filtrados para el buscador inteligente por nombre
  const medicosFiltradosPorBusqueda = medicos.filter(m => {
    if (filtroSede && m.sedeId !== filtroSede) return false;
    if (filtroEspecialidadCitas) {
      const esp = especialidades.find(e => e.id === filtroEspecialidadCitas);
      const depMatch = esp && obtenerDepsEsp(esp).includes(m.departamento);
      if (m.especialidadId !== filtroEspecialidadCitas && !depMatch) return false;
    }
    if (!busquedaMedicoTexto.trim()) return true;
    const q = busquedaMedicoTexto.toLowerCase().trim();
    return (
      (m.nombre && m.nombre.toLowerCase().includes(q)) ||
      (m.departamento && m.departamento.toLowerCase().includes(q)) ||
      (m.especialidadNombre && m.especialidadNombre.toLowerCase().includes(q)) ||
      (m.registroMedico && m.registroMedico.toLowerCase().includes(q))
    );
  });

  const citasFiltradas = citas.filter(c => {
    if (filtroSede && c.sedeId !== filtroSede) return false;
    if (filtroCanal && c.tipoAgendamiento !== filtroCanal) return false;
    if (filtroEstado && c.estado !== filtroEstado) return false;
    if (filtroEspecialidadCitas && c.especialidadId !== filtroEspecialidadCitas) return false;
    
    // Filtro por médico específico seleccionado
    if (filtroMedico && c.medicoId !== filtroMedico) return false;

    // Búsqueda por nombre de médico si el usuario escribió en el buscador pero no seleccionó un ID exacto
    if (!filtroMedico && busquedaMedicoTexto.trim()) {
      const qMed = busquedaMedicoTexto.toLowerCase().trim();
      const medNom = (c.medico?.nombre || '').toLowerCase();
      if (!medNom.includes(qMed)) return false;
    }

    // Filtro por Días
    if (filtroFechaTipo === 'hoy') {
      if (c.fecha !== hoyStr) return false;
    } else if (filtroFechaTipo === 'manana') {
      const manana = new Date();
      manana.setDate(manana.getDate() + 1);
      const mananaStr = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(manana);
      if (c.fecha !== mananaStr) return false;
    } else if (filtroFechaTipo === 'semana') {
      const limite = new Date();
      limite.setDate(limite.getDate() + 7);
      const limiteStr = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(limite);
      if (c.fecha < hoyStr || c.fecha > limiteStr) return false;
    } else if (filtroFechaTipo === 'especifica') {
      if (fechaFiltro && c.fecha !== fechaFiltro) return false;
    }

    // Búsqueda por documento, nombre paciente, radicado o nombre del médico
    if (busquedaDoc) {
      const term = busquedaDoc.toLowerCase().trim();
      const numDoc = (c.pacienteNumDoc || '').toLowerCase();
      const nom = (c.pacienteNombres || '').toLowerCase();
      const ape = (c.pacienteApellidos || '').toLowerCase();
      const rad = (c.codigoCita || '').toLowerCase();
      const medNom = (c.medico?.nombre || '').toLowerCase();
      if (!numDoc.includes(term) && !nom.includes(term) && !ape.includes(term) && !rad.includes(term) && !medNom.includes(term)) {
        return false;
      }
    }

    return true;
  });

  // Funciones de Exportación a Excel y Copiado a Info Salud
  function handleExportarExcel() {
    if (citasFiltradas.length === 0) {
      alert('No hay citas con los filtros seleccionados para exportar a Excel.');
      return;
    }
    const med = medicos.find(m => m.id === filtroMedico);
    const sedeObj = sedes.find(s => s.id === filtroSede);
    const fechaDesc = filtroFechaTipo === 'especifica' ? fechaFiltro : filtroFechaTipo;

    exportarCitasAExcel(citasFiltradas, {
      nombreEspecialista: med ? med.nombre : (busquedaMedicoTexto ? busquedaMedicoTexto : 'Todos'),
      fechaFiltro: fechaDesc,
      sedeFiltro: sedeObj ? sedeObj.nombre : 'Todas'
    });
  }

  function handleCopiarInfoSalud() {
    if (citasFiltradas.length === 0) {
      alert('No hay citas filtradas para copiar.');
      return;
    }

    const headers = [
      'TURNO', 'RADICADO', 'FECHA', 'HORA_INICIO', 'HORA_FIN', 'DURACION',
      'TIPO_DOC', 'DOCUMENTO', 'PACIENTE', 'TELEFONO', 'EPS', 'ESPECIALIDAD',
      'ESPECIALISTA', 'CONSULTORIO', 'SEDE', 'CANAL', 'ESTADO', 'MOTIVO'
    ].join('\t');

    const filas = citasFiltradas.map((c, i) => {
      const dur = c.duracionMinutos || c.medico?.duracionCitaMinutos || 30;
      const fin = calcularHoraFin(c.hora, dur);
      return [
        i + 1,
        c.codigoCita,
        c.fecha,
        c.hora,
        fin,
        `${dur} min`,
        c.pacienteTipoDoc,
        c.pacienteNumDoc,
        `${c.pacienteNombres} ${c.pacienteApellidos}`,
        c.pacienteTelefono,
        c.pacienteAseguradora,
        c.especialidad?.nombre,
        c.medico?.nombre,
        c.medico?.consultorio,
        c.sede?.nombre,
        c.tipoAgendamiento.toUpperCase(),
        c.estado.toUpperCase(),
        c.motivoConsulta
      ].join('\t');
    }).join('\n');

    const tsv = `${headers}\n${filas}`;
    navigator.clipboard.writeText(tsv).then(() => {
      setCopiadoExitoso(true);
      setTimeout(() => setCopiadoExitoso(false), 3500);
    }).catch(err => {
      console.error(err);
      alert('No se pudo copiar automáticamente al portapapeles.');
    });
  }

  // Control de Seguridad: rol admin o superadmin pueden acceder
  if (!usuarioActual || (usuarioActual.rol !== 'admin' && usuarioActual.rol !== 'superadmin')) {
    return (
      <div className="card-panel" style={{ maxWidth: '600px', margin: '3rem auto', padding: '3rem 2rem', textAlign: 'center' }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '16px',
          background: '#FEF3C7',
          color: '#D97706',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.5rem auto'
        }}>
          <ShieldAlert size={36} />
        </div>
        <h2 style={{ fontSize: '1.4rem', color: '#0F172A', marginBottom: '0.8rem' }}>
          Acceso Restringido — Panel Administrativo
        </h2>
        <p style={{ color: '#64748B', fontSize: '0.9rem', marginBottom: '2rem', lineHeight: 1.6 }}>
          Este módulo de configuración y control maestro es exclusivo para personal autorizado de <b>ARCAL Protección Radiológica IPS</b>.
        </p>
        <button
          className="btn btn-primary"
          style={{ padding: '0.9rem 2rem', fontWeight: 800 }}
          onClick={onOpenLogin}
        >
          Iniciar Sesión como Administrador
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Encabezado del Administrador / Super Administrador */}
      <div className="card-panel" style={{ padding: '1.5rem', marginBottom: '1.5rem', borderLeft: isSuperAdmin ? '5px solid #E34A83' : '5px solid var(--brand-cyan)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              className="card-icon-badge"
              style={{
                width: '52px',
                height: '52px',
                background: isSuperAdmin ? 'linear-gradient(135deg, var(--brand-green) 0%, var(--brand-green-hover) 100%)' : 'var(--primary-900)',
                color: isSuperAdmin ? '#E34A83' : 'white',
                border: isSuperAdmin ? '2px solid var(--brand-green-hover)' : 'none'
              }}
            >
              {isSuperAdmin ? <Crown size={26} /> : <Settings size={24} />}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '6px',
                    background: isSuperAdmin ? '#f8dce6ff' : '#E0F2FE',
                    color: isSuperAdmin ? '#E34A83' : '#0369A1'
                  }}
                >
                  {isSuperAdmin ? 'Super Administrador Maestro' : 'Administrador de Sede'}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                  Sesión activa: <b>@{usuarioActual.username}</b>
                </span>
              </div>
              <h2 style={{ fontSize: '1.4rem', color: '#0F172A', margin: 0 }}>
                {isSuperAdmin
                  ? 'Panel de Super Admin — Gestión de Admins, Tiempos Clínicos & Info Salud'
                  : 'Administración General — IPS ARCAL'}
              </h2>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" onClick={cargarTodo} title="Actualizar datos">
              <RefreshCw size={16} /> Actualizar
            </button>
            {subTab === 'sedes' && isSuperAdmin && (
              <button className="btn btn-accent" onClick={abrirModalNuevaSede}>
                <Plus size={18} /> Nueva Sede
              </button>
            )}
            {subTab === 'medicos' && (
              <button className="btn btn-accent" onClick={abrirModalNuevoMedico}>
                <Plus size={18} /> Agregar Médico
              </button>
            )}
            {subTab === 'agentes' && (
              <button className="btn btn-accent" onClick={() => abrirModalNuevoAgente(isSuperAdmin ? 'admin' : 'agente')}>
                <Plus size={18} /> {isSuperAdmin ? 'Crear Administrador / Agente' : 'Registrar Nuevo Agente'}
              </button>
            )}
            {subTab === 'citas' && (
              <button
                className="btn btn-accent"
                onClick={handleExportarExcel}
                style={{ background: 'var(--brand-green-dark)', borderColor: 'var(--brand-green)', color: 'white' }}
                title="Descargar agenda en formato compatible con Info Salud"
              >
                <FileSpreadsheet size={16} /> Exportar Excel
              </button>
            )}
            {subTab === 'curiosos' && (
              <button className="btn btn-accent" onClick={abrirModalNuevoCurioso} style={{ background: 'var(--brand-green-dark)', borderColor: 'var(--brand-green)', color: 'white' }}>
                <Plus size={18} /> Nuevo Dato Curioso
              </button>
            )}
            {subTab === 'galeria' && (
              <button className="btn btn-accent" onClick={abrirModalNuevaGaleria} style={{ background: '#EF5E95', borderColor: '#EF5E95', color: 'white' }}>
                <Plus size={18} /> Agregar a Galería
              </button>
            )}
          </div>
        </div>

        {/* Subpestañas del Administrador */}
        <div className="admin-subtabs-bar">
          <button
            className={`btn ${subTab === 'citas' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('citas')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', fontWeight: 700 }}
          >
            <Calendar size={16} /> Agenda & Citas ({citas.length})
          </button>
          <button
            className={`btn ${subTab === 'medicos' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('medicos')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <Users size={16} /> Especialistas & Tiempos ({medicos.length})
          </button>
          <button
            className={`btn ${subTab === 'agentes' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('agentes')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            {isSuperAdmin ? <Crown size={16} color="#D97706" /> : <UserCheck size={16} />}
            {isSuperAdmin ? `Gestión de Admins & Agentes (${usuarios.length})` : `Agentes de Atención (${usuarios.filter(u => u.rol === 'agente').length})`}
          </button>
          {isSuperAdmin && (
            <button
              className={`btn ${subTab === 'sedes' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('sedes')}
              style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
            >
              <Crown size={15} color="#D97706" />
              <Building2 size={16} /> Sedes Web ({sedes.length})
            </button>
          )}
          <button
            className={`btn ${subTab === 'especialidades' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('especialidades')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <Stethoscope size={16} /> Departamentos & Servicios ({especialidades.length})
          </button>
          <button
            className={`btn ${subTab === 'curiosos' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('curiosos')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <BookOpen size={16} /> Datos Curiosos ({datosCuriosos.length})
          </button>
          <button
            className={`btn ${subTab === 'galeria' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('galeria')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <ImageIcon size={16} /> Galería Multimedia ({galeriaItems.length})
          </button>
          <button
            className={`btn ${subTab === 'pqrs' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('pqrs')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <FileText size={16} /> Atención PQRS ({pqrsList.filter(p => p.estado !== 'Cerrado' && p.estado !== 'Respondido').length} pendientes)
          </button>
          <button
            className={`btn ${subTab === 'metricas' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSubTab('metricas')}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
          >
            <Activity size={16} /> Métricas & KPIs
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SUBPESTAÑA: MÉTRICAS & KPIs */}
      {/* ======================================================== */}
      {subTab === 'metricas' && metricas && (
        <div>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: '#E0F2FE', color: '#0369A1' }}>
                <Calendar size={28} />
              </div>
              <div className="kpi-data">
                <h3>{metricas.totalCitas}</h3>
                <p>Total Citas Registradas</p>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
                <Activity size={28} />
              </div>
              <div className="kpi-data">
                <h3>{metricas.citasHoy}</h3>
                <p>Citas Programadas Hoy</p>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: '#F0FDFA', color: '#0D9488' }}>
                <Users size={28} />
              </div>
              <div className="kpi-data">
                <h3>{metricas.citasWeb}</h3>
                <p>Citas Vía Canal Web</p>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: '#FEF3C7', color: '#B45309' }}>
                <Building2 size={28} />
              </div>
              <div className="kpi-data">
                <h3>{metricas.citasPresenciales}</h3>
                <p>Citas en Taquilla Presencial</p>
              </div>
            </div>
          </div>

          <div className="metricas-subgrid">
            <div className="card-panel">
              <h3 className="panel-title" style={{ marginBottom: '1rem' }}>Citas por Sede</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {metricas.sedesStats.map(s => (
                  <div key={s.sedeId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: '#F8FAFC', borderRadius: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{s.nombre}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{s.ciudad}</div>
                    </div>
                    <span className="badge badge-confirmada" style={{ fontSize: '0.85rem' }}>
                      {s.totalCitas} citas
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-panel">
              <h3 className="panel-title" style={{ marginBottom: '1rem' }}>Citas por Especialidad</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '350px', overflowY: 'auto' }}>
                {metricas.especialidadesStats.map(e => (
                  <div key={e.especialidadId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', background: '#F8FAFC', borderRadius: '8px' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{e.nombre}</div>
                    <span className="badge badge-web" style={{ fontSize: '0.8rem' }}>
                      {e.totalCitas} citas
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* BLOQUE DE ANALÍTICA Y TRÁFICO WEB EN TIEMPO REAL */}
          {/* ======================================================== */}
          {metricas.visitasWeb && (
            <div style={{ marginTop: '2.5rem' }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.8rem',
                marginBottom: '1.2rem',
                borderTop: '2px solid #E2E8F0',
                paddingTop: '1.5rem'
              }}>
                <div>
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: 'var(--brand-cyan)',
                    background: 'var(--brand-cyan-light)',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '9999px',
                    marginBottom: '0.35rem'
                  }}>
                    <Globe size={13} />
                    <span>AUDIENCIA & TRÁFICO EN LÍNEA</span>
                  </div>
                  <h3 style={{ fontSize: '1.25rem', color: '#0F172A', fontWeight: 800, margin: 0 }}>
                    Métricas de Visitas y Tráfico del Sitio Web
                  </h3>
                  <p style={{ color: '#64748B', fontSize: '0.82rem', margin: '0.2rem 0 0 0' }}>
                    Monitoreo en tiempo real de pacientes y visitantes, dispositivos de acceso y secciones más consultadas de la IPS.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    onClick={cargarDatos}
                    className="btn btn-secondary"
                    title="Actualizar métricas en tiempo real"
                    style={{ fontSize: '0.78rem', padding: '0.45rem 0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <RefreshCw size={14} className={loading ? 'spin' : ''} />
                    Actualizar Tráfico
                  </button>
                </div>
              </div>

              {/* Tarjetas KPI de Tráfico Web */}
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: '#E0F2FE', color: '#0284C7' }}>
                    <Globe size={28} />
                  </div>
                  <div className="kpi-data">
                    <h3>{metricas.visitasWeb.total.toLocaleString()}</h3>
                    <p>Total Visitas Web Acumuladas</p>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: '#DCFCE7', color: '#16A34A' }}>
                    <TrendingUp size={28} />
                  </div>
                  <div className="kpi-data">
                    <h3>{metricas.visitasWeb.hoy.toLocaleString()}</h3>
                    <p>Visitas Registradas Hoy</p>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: '#F3E8FF', color: '#9333EA' }}>
                    <Calendar size={28} />
                  </div>
                  <div className="kpi-data">
                    <h3>{metricas.visitasWeb.mes.toLocaleString()}</h3>
                    <p>Visitas Durante Este Mes</p>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-icon" style={{ background: '#FEF3C7', color: '#D97706' }}>
                    <Smartphone size={28} />
                  </div>
                  <div className="kpi-data">
                    <h3>{metricas.visitasWeb.pctMovil}%</h3>
                    <p>Tráfico Móvil ({metricas.visitasWeb.movil} celulares)</p>
                  </div>
                </div>
              </div>

              {/* Subcuadrícula de Análisis Detallado */}
              <div className="metricas-subgrid" style={{ marginTop: '1.25rem' }}>
                {/* Panel: Secciones Más Visitadas */}
                <div className="card-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h4 className="panel-title" style={{ margin: 0, fontSize: '0.98rem' }}>
                      Secciones Más Visitadas
                    </h4>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>
                      Distribución por módulo
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {metricas.visitasWeb.porSeccion.map((sec, idx) => (
                      <div key={idx} style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1E293B' }}>
                            {sec.nombre}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>
                              {sec.cantidad} visitas
                            </span>
                            <span className="badge badge-web" style={{ fontSize: '0.75rem', padding: '0.15rem 0.45rem' }}>
                              {sec.porcentaje}%
                            </span>
                          </div>
                        </div>
                        {/* Barra de progreso */}
                        <div style={{ width: '100%', height: '7px', background: '#E2E8F0', borderRadius: '9999px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.max(sec.porcentaje, 4)}%`,
                              height: '100%',
                              background: idx === 0 ? 'var(--brand-cyan)' : (idx === 1 ? 'var(--brand-green)' : '#F59E0B'),
                              borderRadius: '9999px',
                              transition: 'width 0.4s ease'
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Panel: Dispositivos de Acceso & Tendencia */}
                <div className="card-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h4 className="panel-title" style={{ margin: 0, fontSize: '0.98rem' }}>
                      Dispositivos & Tendencia Diaria
                    </h4>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>
                      Últimos 7 días
                    </span>
                  </div>

                  {/* Comparativa Celular vs Computador */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    <div style={{
                      padding: '0.85rem',
                      background: '#FFFBEB',
                      border: '1.5px solid #FDE68A',
                      borderRadius: '10px',
                      textAlign: 'center'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.3rem', color: '#D97706' }}>
                        <Smartphone size={24} />
                      </div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#B45309' }}>
                        {metricas.visitasWeb.pctMovil}%
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#78350F', fontWeight: 700 }}>
                        Teléfonos Celulares
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#92400E' }}>
                        {metricas.visitasWeb.movil} accesos móviles
                      </div>
                    </div>

                    <div style={{
                      padding: '0.85rem',
                      background: '#F0F9FF',
                      border: '1.5px solid #BAE6FD',
                      borderRadius: '10px',
                      textAlign: 'center'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.3rem', color: '#0284C7' }}>
                        <Monitor size={24} />
                      </div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0369A1' }}>
                        {metricas.visitasWeb.pctComputador}%
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#0C4A6E', fontWeight: 700 }}>
                        Computadores & PC
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#075985' }}>
                        {metricas.visitasWeb.computador} accesos de escritorio
                      </div>
                    </div>
                  </div>

                  {/* Tendencia últimos 7 días */}
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <BarChart2 size={14} />
                      <span>Evolución diaria de visitas (última semana)</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '0.4rem', height: '110px', background: '#F8FAFC', padding: '0.75rem 0.5rem 0.4rem 0.5rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                      {metricas.visitasWeb.ultimos7Dias.map((dia, idx) => {
                        const maxVisitas = Math.max(...metricas.visitasWeb.ultimos7Dias.map(d => d.visitas), 1);
                        const alturaPct = Math.round((dia.visitas / maxVisitas) * 75);
                        return (
                          <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#0F172A', marginBottom: '3px' }}>
                              {dia.visitas}
                            </span>
                            <div
                              style={{
                                width: '80%',
                                minHeight: '6px',
                                height: `${Math.max(alturaPct, 8)}%`,
                                background: idx === metricas.visitasWeb.ultimos7Dias.length - 1 ? 'var(--brand-green)' : 'var(--brand-cyan)',
                                borderRadius: '4px 4px 0 0',
                                transition: 'height 0.3s ease'
                              }}
                              title={`${dia.fecha}: ${dia.visitas} visitas`}
                            />
                            <span style={{ fontSize: '0.65rem', color: '#64748B', marginTop: '4px', whiteSpace: 'nowrap' }}>
                              {dia.etiqueta}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE SEDES (EXCLUSIVO SUPER ADMIN) */}
      {/* ======================================================== */}
      {subTab === 'sedes' && isSuperAdmin && (
        <div className="card-panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Crown size={20} color="#D97706" />
                <Building2 size={20} color="#028090" />
                Sedes Habilitadas de IPS ARCAL (Portal Web & Citas)
              </h3>
              <p className="panel-subtitle">Los cambios realizados aquí se reflejan en tiempo real tanto en la Página Web Institucional y Footer como en el Agendamiento de Citas.</p>
            </div>
            <button className="btn btn-accent" onClick={abrirModalNuevaSede}>
              <Plus size={18} /> Agregar Sede
            </button>
          </div>

          <div className="selection-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
            {sedes.map(sede => {
              const emailLimpio = sede.email && sede.email.includes('@') && !sede.email.includes('[') ? sede.email : '';
              const visibleEnWeb = sede.activa !== false && sede.mostrarEnWeb !== false;

              return (
                <div
                  key={sede.id}
                  className="select-card"
                  style={{ cursor: 'default', borderTop: `4px solid ${sede.colorPortal || 'var(--brand-cyan)'}` }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span className="brand-tag">{sede.codigo}</span>
                      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.18rem 0.5rem',
                            borderRadius: '9999px',
                            background: visibleEnWeb ? '#E0F2FE' : '#F1F5F9',
                            color: visibleEnWeb ? '#0369A1' : '#64748B',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                        >
                          <Eye size={11} />
                          {visibleEnWeb ? 'Visible en Web' : 'Oculta en Web'}
                        </span>
                        <span className={`badge ${sede.activa ? 'badge-confirmada' : 'badge-cancelada'}`}>
                          {sede.activa ? 'Activa' : 'Inactiva'}
                        </span>
                      </div>
                    </div>

                    <h4 style={{ fontSize: '1.15rem', margin: '0.6rem 0 0.3rem' }}>{sede.nombre}</h4>
                    <div style={{ fontSize: '0.8rem', color: '#028090', fontWeight: 700, marginBottom: '0.6rem' }}>
                      {sede.ciudad}
                    </div>

                    <p style={{ fontSize: '0.85rem', color: '#475569' }}>{sede.direccion}</p>

                    <div className="card-meta-list" style={{ marginTop: '0.8rem' }}>
                      {sede.telefono && <div className="card-meta-item"><b>Teléfono:</b> {sede.telefono}</div>}
                      {sede.whatsapp && <div className="card-meta-item"><b>WhatsApp / PBX:</b> {sede.whatsapp}</div>}
                      {emailLimpio && <div className="card-meta-item"><b>Correo:</b> {emailLimpio}</div>}
                      {sede.descripcionWeb && <div className="card-meta-item"><b>Servicios Web:</b> {sede.descripcionWeb}</div>}
                      <div className="card-meta-item"><b>Horario:</b> {sede.horarioAtencion}</div>
                      <div className="card-meta-item"><b>Consultorios:</b> {sede.consultorios} habilitados</div>
                    </div>

                    <div style={{ marginTop: '0.8rem', borderTop: '1px dashed #E2E8F0', paddingTop: '0.6rem' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>
                        Especialidades habilitadas ({sede.especialidadesHabilitadas?.length || 0}):
                      </div>
                      {(!sede.especialidadesHabilitadas || sede.especialidadesHabilitadas.length === 0) ? (
                        <span style={{ fontSize: '0.75rem', color: '#94A3B8', fontStyle: 'italic' }}>
                          Sin especialidades habilitadas
                        </span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                          {(sede.especialidadesDetalle && sede.especialidadesDetalle.length > 0
                            ? sede.especialidadesDetalle
                            : especialidades.filter(e => sede.especialidadesHabilitadas?.includes(e.id))
                          ).map(esp => (
                            <span
                              key={esp.id}
                              style={{
                                fontSize: '0.7rem',
                                background: '#F0FDF4',
                                color: '#166534',
                                border: '1px solid #BBF7D0',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '6px',
                                fontWeight: 600
                              }}
                            >
                              {esp.nombre}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.2rem', borderTop: '1px solid #E2E8F0', paddingTop: '0.8rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ flex: 1, padding: '0.45rem', fontSize: '0.8rem' }}
                      onClick={() => abrirModalEditarSede(sede)}
                    >
                      <Edit2 size={14} /> Editar Sede
                    </button>
                    <button
                      className={`btn ${sede.activa ? 'btn-danger' : 'btn-secondary'}`}
                      style={{ padding: '0.45rem 0.8rem', fontSize: '0.8rem' }}
                      onClick={() => toggleEstadoSede(sede)}
                    >
                      {sede.activa ? 'Desactivar' : 'Activar'}
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.45rem 0.65rem', fontSize: '0.8rem', color: '#DC2626', borderColor: '#FECACA' }}
                      onClick={() => eliminarSedePermanente(sede)}
                      title="Eliminar sede definitivamente"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE DEPARTAMENTOS Y SERVICIOS INSCRITOS */}
      {/* ======================================================== */}
      {subTab === 'especialidades' && (
        <div className="card-panel">
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3 className="panel-title">
                <Layers size={20} color="#028090" />
                Departamentos Clínicos & Servicios Inscritos ({departamentos.length} departamentos • {especialidades.length} servicios)
              </h3>
              <p className="panel-subtitle">
                Asigne, cambie o retire los servicios inscritos en cada departamento. Al modificar los servicios de un departamento, todos los médicos asignados a ese departamento actualizarán automáticamente su oferta de atención.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={abrirModalNuevoDepartamento}>
                <Plus size={16} /> Nuevo Departamento
              </button>
              <button className="btn btn-accent" onClick={abrirModalNuevaEspecialidad}>
                <Plus size={16} /> Nuevo Servicio
              </button>
            </div>
          </div>

          {/* Selector de Vista Interna: Departamentos vs Catálogo de Servicios */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.35rem', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.85rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${vistaEspTab === 'departamentos' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '0.82rem', padding: '0.5rem 1rem', fontWeight: 700 }}
                onClick={() => setVistaEspTab('departamentos')}
              >
                <Layers size={15} /> Departamentos y Servicios Inscritos ({departamentos.length})
              </button>
              <button
                type="button"
                className={`btn ${vistaEspTab === 'servicios' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '0.82rem', padding: '0.5rem 1rem', fontWeight: 700 }}
                onClick={() => setVistaEspTab('servicios')}
              >
                <Stethoscope size={15} /> Catálogo Completo de Servicios ({especialidades.length})
              </button>
            </div>

            {(() => {
              const sinDeptoCount = especialidades.filter(e => obtenerDepsEsp(e).length === 0).length;
              if (sinDeptoCount === 0) return null;
              return (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.76rem', padding: '0.35rem 0.75rem', background: '#FEF3C7', borderColor: '#FDE68A', color: '#92400E', fontWeight: 700 }}
                  onClick={() => {
                    setVistaEspTab('servicios');
                    setFiltroDepartamentoEsp('__sin_departamento__');
                  }}
                >
                  <AlertCircle size={14} /> {sinDeptoCount} servicio(s) sin departamento asignado
                </button>
              );
            })()}
          </div>

          {/* ========================================= */}
          {/* VISTA A: GESTIÓN POR DEPARTAMENTO */}
          {/* ========================================= */}
          {vistaEspTab === 'departamentos' && (
            <div>
              <div style={{ position: 'relative', maxWidth: '460px', marginBottom: '1.25rem' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '2.4rem' }}
                  placeholder="Buscar departamento o servicio inscrito..."
                  value={busquedaDeptoTexto}
                  onChange={e => setBusquedaDeptoTexto(e.target.value)}
                />
                {busquedaDeptoTexto && (
                  <button
                    type="button"
                    onClick={() => setBusquedaDeptoTexto('')}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {(() => {
                const q = busquedaDeptoTexto.toLowerCase().trim();
                const deptosFiltrados = departamentos.filter(dep => {
                  if (!q) return true;
                  if ((dep.nombre || '').toLowerCase().includes(q)) return true;
                  const serviciosDep = especialidades.filter(e => obtenerDepsEsp(e).includes(dep.nombre));
                  return serviciosDep.some(s =>
                    (s.nombre || '').toLowerCase().includes(q) ||
                    (s.codigo || '').toLowerCase().includes(q)
                  );
                });

                if (deptosFiltrados.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '3rem 1rem', background: '#F8FAFC', borderRadius: '14px', border: '1.5px dashed #CBD5E1' }}>
                      <Layers size={40} style={{ opacity: 0.35, margin: '0 auto 0.6rem', display: 'block', color: 'var(--brand-cyan)' }} />
                      <div style={{ fontWeight: 800, color: '#1E293B' }}>No se encontraron departamentos</div>
                      <button type="button" className="btn btn-primary" style={{ marginTop: '0.9rem' }} onClick={abrirModalNuevoDepartamento}>
                        <Plus size={15} /> Crear Departamento
                      </button>
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '1.25rem' }}>
                    {deptosFiltrados.map(depto => {
                      const serviciosDep = especialidades.filter(e => obtenerDepsEsp(e).includes(depto.nombre));
                      const medicosDep = medicos.filter(m => m.departamento === depto.nombre);
                      const previewServicios = serviciosDep.slice(0, 6);

                      return (
                        <div
                          key={depto.id}
                          style={{
                            background: '#FFFFFF',
                            border: '1.5px solid #E2E8F0',
                            borderTop: `4px solid ${depto.activo !== false ? 'var(--brand-cyan)' : '#94A3B8'}`,
                            borderRadius: '14px',
                            padding: '1.25rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            opacity: depto.activo === false ? 0.72 : 1
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.6rem' }}>
                              <h4 style={{ fontSize: '1.08rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                                {depto.nombre}
                              </h4>
                              <span className={`badge ${depto.activo !== false ? 'badge-confirmada' : 'badge-cancelada'}`}>
                                {depto.activo !== false ? 'Activo' : 'Inactivo'}
                              </span>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#E0F2FE', color: '#0369A1' }}>
                                {serviciosDep.length} {serviciosDep.length === 1 ? 'servicio inscrito' : 'servicios inscritos'}
                              </span>
                              <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '6px', background: '#F0FDF4', color: '#15803D' }}>
                                {medicosDep.length} {medicosDep.length === 1 ? 'médico asignado' : 'médicos asignados'}
                              </span>
                            </div>

                            {/* Lista rápida de servicios inscritos con opción de quitar en 1 clic */}
                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem', minHeight: '92px' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                                Servicios inscritos en este departamento:
                              </div>
                              {serviciosDep.length === 0 ? (
                                <div style={{ fontSize: '0.78rem', color: '#94A3B8', fontStyle: 'italic' }}>
                                  Sin servicios inscritos actualmente. Haga clic en "Poner / Quitar Servicios" para agregar.
                                </div>
                              ) : (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                  {previewServicios.map(serv => (
                                    <span
                                      key={serv.id}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.3rem',
                                        fontSize: '0.73rem',
                                        fontWeight: 600,
                                        background: '#FFFFFF',
                                        border: '1px solid #CBD5E1',
                                        color: '#1E293B',
                                        padding: '0.2rem 0.45rem',
                                        borderRadius: '6px'
                                      }}
                                    >
                                      <span>{serv.nombre}</span>
                                      <button
                                        type="button"
                                        onClick={() => quitarServicioRapidoDeDepartamento(depto.nombre, serv)}
                                        title={`Quitar "${serv.nombre}" de ${depto.nombre}`}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer',
                                          color: '#DC2626',
                                          display: 'inline-flex',
                                          alignItems: 'center'
                                        }}
                                      >
                                        <X size={12} />
                                      </button>
                                    </span>
                                  ))}
                                  {serviciosDep.length > 6 && (
                                    <button
                                      type="button"
                                      onClick={() => abrirModalGestionarDepartamento(depto)}
                                      style={{
                                        fontSize: '0.73rem',
                                        fontWeight: 700,
                                        background: 'var(--brand-cyan-light)',
                                        color: 'var(--brand-cyan-dark)',
                                        border: 'none',
                                        padding: '0.2rem 0.55rem',
                                        borderRadius: '6px',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      +{serviciosDep.length - 6} más...
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ marginTop: '1rem', paddingTop: '0.8rem', borderTop: '1px solid #E2E8F0', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ flex: '1 1 auto', fontSize: '0.78rem', padding: '0.45rem 0.75rem' }}
                              onClick={() => abrirModalGestionarDepartamento(depto)}
                            >
                              <Sliders size={13} /> Poner / Quitar Servicios
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: '0.76rem', padding: '0.45rem 0.65rem' }}
                              onClick={() => {
                                setFiltroDepartamentoEsp(depto.nombre);
                                setVistaEspTab('servicios');
                              }}
                              title="Ver los servicios de este departamento en el catálogo"
                            >
                              <Eye size={13} /> Ver
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: '0.76rem', padding: '0.45rem 0.65rem' }}
                              onClick={() => toggleEstadoDepartamento(depto)}
                              title={depto.activo !== false ? 'Desactivar departamento' : 'Activar departamento'}
                            >
                              {depto.activo !== false ? 'Ocultar' : 'Activar'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ padding: '0.45rem 0.6rem', fontSize: '0.76rem', background: '#FEE2E2', color: '#DC2626', borderColor: '#FCA5A5' }}
                              onClick={() => eliminarDepartamento(depto)}
                              title="Eliminar departamento"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ========================================= */}
          {/* VISTA B: CATÁLOGO COMPLETO DE SERVICIOS */}
          {/* ========================================= */}
          {vistaEspTab === 'servicios' && (
            <div>
              {/* Buscador inteligente y Filtros por Departamento */}
              <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', marginBottom: '1.2rem', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: '1 1 300px', minWidth: '240px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '2.4rem' }}
                    placeholder="Buscar servicio por nombre, código CUPS o departamento..."
                    value={busquedaEspecialidadTexto}
                    onChange={e => setBusquedaEspecialidadTexto(e.target.value)}
                  />
                  {busquedaEspecialidadTexto && (
                    <button
                      type="button"
                      onClick={() => setBusquedaEspecialidadTexto('')}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {filtroDepartamentoEsp !== 'todos' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '0.78rem', padding: '0.45rem 0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => setFiltroDepartamentoEsp('todos')}
                  >
                    Limpiar filtro ({filtroDepartamentoEsp === '__sin_departamento__' ? 'Sin departamento' : filtroDepartamentoEsp}) <X size={12} />
                  </button>
                )}

                {filtroDepartamentoEsp !== 'todos' && filtroDepartamentoEsp !== '__sin_departamento__' && (() => {
                  const depObj = departamentos.find(d => d.nombre === filtroDepartamentoEsp);
                  if (!depObj) return null;
                  return (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.78rem', padding: '0.45rem 0.85rem' }}
                      onClick={() => abrirModalGestionarDepartamento(depObj)}
                    >
                      <Sliders size={13} /> Poner / Quitar Servicios de "{depObj.nombre}"
                    </button>
                  );
                })()}
              </div>

              {/* Botones por Departamento */}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.5rem', background: '#F8FAFC', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                <button
                  type="button"
                  className={`btn ${filtroDepartamentoEsp === 'todos' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                  onClick={() => setFiltroDepartamentoEsp('todos')}
                >
                  Todos ({especialidades.length})
                </button>
                {(() => {
                  const sinDeptoCount = especialidades.filter(e => obtenerDepsEsp(e).length === 0).length;
                  return (
                    <button
                      type="button"
                      className={`btn ${filtroDepartamentoEsp === '__sin_departamento__' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{
                        fontSize: '0.78rem',
                        padding: '0.35rem 0.75rem',
                        ...(filtroDepartamentoEsp !== '__sin_departamento__' && sinDeptoCount > 0 ? { background: '#FEF3C7', borderColor: '#FDE68A', color: '#92400E' } : {})
                      }}
                      onClick={() => setFiltroDepartamentoEsp('__sin_departamento__')}
                    >
                      Sin Departamento ({sinDeptoCount})
                    </button>
                  );
                })()}
                {departamentos.map(dep => {
                  const count = especialidades.filter(e => obtenerDepsEsp(e).includes(dep.nombre)).length;
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      className={`btn ${filtroDepartamentoEsp === dep.nombre ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                      onClick={() => setFiltroDepartamentoEsp(dep.nombre)}
                    >
                      {dep.nombre} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Grid de Especialidades */}
              {(() => {
                const filtradas = especialidades.filter(esp => {
                  const depsEsp = obtenerDepsEsp(esp);
                  if (filtroDepartamentoEsp === '__sin_departamento__') {
                    if (depsEsp.length > 0) return false;
                  } else if (filtroDepartamentoEsp !== 'todos' && !depsEsp.includes(filtroDepartamentoEsp)) {
                    return false;
                  }
                  if (busquedaEspecialidadTexto.trim()) {
                    const q = busquedaEspecialidadTexto.toLowerCase().trim();
                    const matchNom = (esp.nombre || '').toLowerCase().includes(q);
                    const matchCod = (esp.codigo || '').toLowerCase().includes(q);
                    const matchDep = depsEsp.some(d => d.toLowerCase().includes(q));
                    const matchDesc = (esp.descripcion || '').toLowerCase().includes(q);
                    return matchNom || matchCod || matchDep || matchDesc;
                  }
                  return true;
                });

                if (filtradas.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '3.5rem 1rem', background: '#F8FAFC', borderRadius: '16px', border: '1.5px dashed #CBD5E1' }}>
                      <Stethoscope size={44} style={{ opacity: 0.35, margin: '0 auto 0.75rem', display: 'block', color: 'var(--brand-cyan)' }} />
                      <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1E293B' }}>No se encontraron servicios</div>
                      <div style={{ fontSize: '0.85rem', marginTop: '0.35rem', color: '#64748B' }}>
                        {busquedaEspecialidadTexto ? 'No hay resultados que coincidan con la búsqueda.' : 'No hay servicios inscritos en este departamento.'}
                      </div>
                      <button
                        type="button"
                        className="btn btn-accent"
                        style={{ marginTop: '1rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={abrirModalNuevaEspecialidad}
                      >
                        <Plus size={16} /> Agregar Nuevo Servicio
                      </button>
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '1.25rem' }}>
                    {filtradas.map(esp => {
                      const depsEsp = obtenerDepsEsp(esp);
                      return (
                        <div
                          key={esp.id}
                          style={{
                            background: '#FFFFFF',
                            border: '1.5px solid #E2E8F0',
                            borderRadius: '16px',
                            padding: '1.5rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            opacity: esp.activa === false ? 0.75 : 1,
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                <span className="badge badge-web">{esp.codigo}</span>
                                {depsEsp.length === 0 ? (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '0.2rem 0.5rem',
                                    borderRadius: '6px',
                                    background: '#FEF3C7',
                                    color: '#92400E'
                                  }}>
                                    Sin departamento asignado
                                  </span>
                                ) : (
                                  depsEsp.map(depNom => (
                                    <span
                                      key={depNom}
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        padding: '0.2rem 0.5rem',
                                        borderRadius: '6px',
                                        background: 'var(--brand-cyan-light)',
                                        color: 'var(--brand-cyan-dark)'
                                      }}
                                    >
                                      {depNom}
                                    </span>
                                  ))
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{esp.duracionMinutos} min</span>
                                <span className={`badge ${esp.activa !== false ? 'badge-confirmada' : 'badge-cancelada'}`}>
                                  {esp.activa !== false ? 'Activa' : 'Inactiva'}
                                </span>
                              </div>
                            </div>

                            <h4 style={{ fontSize: '1.15rem', color: '#0F172A', marginBottom: '0.4rem', fontWeight: 800 }}>{esp.nombre}</h4>
                            <p style={{ fontSize: '0.84rem', color: '#64748B', marginBottom: '1rem', lineHeight: '1.45' }}>
                              {esp.descripcion || 'Sin descripción detallada.'}
                            </p>

                            <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', padding: '0.8rem', borderRadius: '10px' }}>
                              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#92400E', marginBottom: '0.4rem' }}>
                                Recomendaciones para el PDF:
                              </div>
                              {Array.isArray(esp.recomendaciones) && esp.recomendaciones.length > 0 ? (
                                <ul style={{ paddingLeft: '1.2rem', fontSize: '0.76rem', color: '#78350F', lineHeight: '1.4' }}>
                                  {esp.recomendaciones.map((r, i) => (
                                    <li key={i} style={{ marginBottom: '0.25rem' }}>{r}</li>
                                  ))}
                                </ul>
                              ) : (
                                <span style={{ fontSize: '0.75rem', color: '#B45309', fontStyle: 'italic' }}>
                                  Sin recomendaciones específicas registradas.
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ marginTop: '1.2rem', borderTop: '1px solid #E2E8F0', paddingTop: '0.8rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              className="btn btn-secondary"
                              style={{ flex: '1 1 auto', fontSize: '0.78rem', padding: '0.45rem 0.65rem' }}
                              onClick={() => abrirModalEditarEspecialidad(esp)}
                              title="Editar datos, departamentos y recomendaciones de este servicio"
                            >
                              <Edit2 size={13} /> Editar
                            </button>
                            {filtroDepartamentoEsp !== 'todos' && filtroDepartamentoEsp !== '__sin_departamento__' && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: '0.76rem', padding: '0.45rem 0.65rem', color: '#B45309', borderColor: '#FDE68A', background: '#FFFBEB' }}
                                onClick={() => quitarServicioRapidoDeDepartamento(filtroDepartamentoEsp, esp)}
                                title={`Quitar este servicio de ${filtroDepartamentoEsp}`}
                              >
                                <X size={13} /> Quitar de depto
                              </button>
                            )}
                            <button
                              className={`btn ${esp.activa !== false ? 'btn-secondary' : 'btn-primary'}`}
                              style={{ fontSize: '0.78rem', padding: '0.45rem 0.65rem' }}
                              onClick={() => toggleEstadoEspecialidad(esp)}
                              title={esp.activa !== false ? 'Desactivar servicio' : 'Activar servicio'}
                            >
                              {esp.activa !== false ? 'Desactivar' : 'Activar'}
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ padding: '0.45rem 0.65rem', fontSize: '0.78rem', background: '#FEE2E2', color: '#DC2626', borderColor: '#FCA5A5' }}
                              onClick={() => eliminarEspecialidad(esp)}
                              title="Eliminar servicio definitivamente"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE MÉDICOS */}
      {/* ======================================================== */}
      {subTab === 'medicos' && (
        <div className="card-panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                <Users size={20} color="#028090" />
                Cuerpo Médico Especialista
              </h3>
              <p className="panel-subtitle">Profesionales adscritos a las sedes de IPS ARCAL.</p>
            </div>
            <button className="btn btn-accent" onClick={abrirModalNuevoMedico}>
              <Plus size={18} /> Registrar Especialista
            </button>
          </div>

          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Nombre del Profesional</th>
                  <th>Registro Médico</th>
                  <th>Departamento Clínico (REPS)</th>
                  <th>Sede & Consultorio</th>
                  <th>Horario Jornada</th>
                  <th>Duración Cita</th>
                  <th>Pausas Programadas</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {medicos.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748B' }}>
                      <Users size={44} style={{ opacity: 0.35, margin: '0 auto 0.75rem', display: 'block', color: 'var(--brand-blue)' }} />
                      <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1E293B' }}>No hay médicos registrados</div>
                      <div style={{ fontSize: '0.85rem', marginTop: '0.35rem', color: '#64748B' }}>
                        Empieza a registrar los profesionales especialistas de la IPS haciendo clic en <b>"Registrar Especialista"</b>.
                      </div>
                    </td>
                  </tr>
                ) : (
                  medicos.map(med => {
                  const duracion = med.duracionCitaMinutos || 30;
                  const pausas = Array.isArray(med.pausas) ? med.pausas : [];
                  return (
                    <tr key={med.id}>
                      <td>
                        <div style={{ fontWeight: 800, color: '#0F172A' }}>{med.nombre}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Días: {(med.diasAtencion || []).join(', ') || 'Lun - Vie'}</div>
                      </td>
                      <td><span className="badge badge-web">{med.registroMedico}</span></td>
                      <td><span className="badge" style={{ background: '#E0F2FE', color: '#0369A1', border: '1px solid #BAE6FD', fontWeight: 700 }}>{med.departamento || med.especialidadNombre}</span></td>
                      <td>
                        <div>{med.sedeNombre}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{med.consultorio}</div>
                      </td>
                      <td>{med.horaInicio} - {med.horaFin}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <span
                            className="badge"
                            style={{
                              background: duracion === 30 ? '#F1F5F9' : '#FEF3C7',
                              color: duracion === 30 ? '#475569' : '#B45309',
                              border: duracion === 30 ? '1px solid #CBD5E1' : '1px solid #FDE68A',
                              fontWeight: 700
                            }}
                          >
                            <Clock size={12} style={{ marginRight: '0.2rem' }} />
                            {duracion} min {duracion === 30 ? '(Predet.)' : 'Personalizado'}
                          </span>
                        </div>
                      </td>
                      <td>
                        {pausas.length === 0 ? (
                          <span style={{ fontSize: '0.75rem', color: '#94A3B8', fontStyle: 'italic' }}>
                            Sin pausas
                          </span>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            {pausas.map(p => (
                              <span
                                key={p.id}
                                style={{
                                  fontSize: '0.72rem',
                                  background: '#FFFBEB',
                                  color: '#92400E',
                                  border: '1px solid #FCD34D',
                                  padding: '0.15rem 0.45rem',
                                  borderRadius: '6px',
                                  fontWeight: 600,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem'
                                }}
                                title={p.motivo}
                              >
                                <Coffee size={11} /> {p.horaInicio} - {p.horaFin}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${med.activo !== false ? 'badge-confirmada' : 'badge-cancelada'}`}>
                          {med.activo !== false ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {isSuperAdmin && (
                            <button
                              className="btn btn-secondary"
                              style={{
                                padding: '0.35rem 0.65rem',
                                fontSize: '0.75rem',
                                color: '#B45309',
                                borderColor: '#FDE68A',
                                background: '#FFFBEB',
                                fontWeight: 700
                              }}
                              onClick={() => abrirModalConfigurarPausas(med)}
                              title="Gestionar duración de consulta y franjas de descanso (Exclusivo Super Admin)"
                            >
                              <Sliders size={13} /> Tiempos & Pausas
                            </button>
                          )}
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                            onClick={() => abrirModalEditarMedico(med)}
                            title="Editar profesional"
                          >
                            <Edit2 size={13} /> Editar
                          </button>
                          <button
                            className={`btn ${med.activo !== false ? 'btn-danger' : 'btn-secondary'}`}
                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                            onClick={() => toggleEstadoMedico(med)}
                            title={med.activo !== false ? 'Desactivar médico' : 'Activar médico'}
                          >
                            {med.activo !== false ? 'Desactivar' : 'Activar'}
                          </button>
                          {isSuperAdmin && (
                            <button
                              className="btn btn-danger"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', background: '#FEE2E2', color: '#DC2626', borderColor: '#FCA5A5' }}
                              onClick={() => eliminarMedicoDefinitivo(med)}
                              title="Eliminar médico definitivamente del sistema"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE USUARIOS / ADMINISTRADORES / AGENTES */}
      {/* ======================================================== */}
      {subTab === 'agentes' && (
        <div className="card-panel">
          <div className="panel-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                {isSuperAdmin && (
                  <span style={{ fontSize: '0.72rem', background: '#FEF3C7', color: '#B45309', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                    CONTROL DE ACCESOS SUPER ADMIN
                  </span>
                )}
              </div>
              <h3 className="panel-title">
                {isSuperAdmin ? <Crown size={20} color="#D97706" /> : <Users size={20} color="#028090" />}
                {isSuperAdmin ? 'Gestión de Administradores y Agentes de Atención' : 'Agentes de Atención al Cliente & Recepción'}
              </h3>
              <p className="panel-subtitle">
                {isSuperAdmin
                  ? 'Como Super Administrador puede crear, habilitar, editar y dar de baja cuentas de Administrador y Agentes de Atención de IPS ARCAL.'
                  : 'Administre el personal de ventanilla, asigne las sedes permitidas a cada agente y controle su estado de acceso.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {isSuperAdmin && (
                <button
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 100%)', border: '1px solid #F59E0B' }}
                  onClick={() => abrirModalNuevoAgente('admin')}
                >
                  <Plus size={18} color="#FBBF24" /> Crear Administrador
                </button>
              )}
              <button className="btn btn-accent" onClick={() => abrirModalNuevoAgente('agente')}>
                <Plus size={18} /> Registrar Agente
              </button>
            </div>
          </div>

          {/* Filtro por Rol (Exclusivo Super Admin) */}
          {isSuperAdmin && (
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.2rem', flexWrap: 'wrap' }}>
              {[
                { id: 'todos', label: `Todos los Usuarios (${usuarios.length})` },
                { id: 'admin', label: `Administradores (${usuarios.filter(u => u.rol === 'admin').length})` },
                { id: 'agente', label: `Agentes de Atención (${usuarios.filter(u => u.rol === 'agente').length})` },
                { id: 'superadmin', label: `Super Admin (${usuarios.filter(u => u.rol === 'superadmin').length})` }
              ].map(f => (
                <button
                  key={f.id}
                  className={`btn ${filtroRolUsuario === f.id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                  onClick={() => setFiltroRolUsuario(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Usuario / Nombre</th>
                  <th>Rol en el Sistema</th>
                  <th>Login (Usuario)</th>
                  <th>Cargo</th>
                  <th>Sedes Autorizadas</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const listaUsuarios = usuarios.filter(u => {
                    if (!isSuperAdmin) return u.rol === 'agente';
                    if (filtroRolUsuario === 'todos') return true;
                    return u.rol === filtroRolUsuario;
                  });

                  if (listaUsuarios.length === 0) {
                    return (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem', color: '#64748B' }}>
                          No hay usuarios que coincidan con el filtro seleccionado.
                        </td>
                      </tr>
                    );
                  }

                  return listaUsuarios.map(usr => {
                    const esSuper = usr.rol === 'superadmin';
                    const esAdmin = usr.rol === 'admin';
                    const esActual = usr.id === usuarioActual.id;

                    return (
                      <tr key={usr.id} style={esSuper ? { background: '#FFFDF5' } : {}}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ fontWeight: 800, color: '#0F172A' }}>{usr.nombre}</div>
                            {esActual && (
                              <span style={{ fontSize: '0.65rem', background: '#DCFCE7', color: '#15803D', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 800 }}>
                                TU CUENTA
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{usr.email || 'Sin correo registrado'}</div>
                        </td>
                        <td>
                          {esSuper ? (
                            <span className="badge" style={{ background: '#FEF3C7', color: '#92400E', border: '1px solid #FCD34D', fontWeight: 800 }}>
                              SUPER ADMIN
                            </span>
                          ) : esAdmin ? (
                            <span className="badge" style={{ background: '#EDE9FE', color: '#5B21B6', border: '1px solid #DDD6FE', fontWeight: 800 }}>
                              ADMINISTRADOR
                            </span>
                          ) : (
                            <span className="badge badge-web" style={{ fontWeight: 700 }}>
                              AGENTE
                            </span>
                          )}
                        </td>
                        <td>
                          <span className="badge badge-web" style={{ textTransform: 'none', fontWeight: 700 }}>
                            @{usr.username}
                          </span>
                        </td>
                        <td>{usr.cargo || (esSuper ? 'Super Administrador' : esAdmin ? 'Administrador' : 'Agente')}</td>
                        <td>
                          {esSuper || esAdmin ? (
                            <span style={{ fontSize: '0.75rem', color: '#0369A1', fontWeight: 700, background: '#E0F2FE', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                              Todas las Sedes (Maestro)
                            </span>
                          ) : (
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', maxWidth: '280px' }}>
                              {usr.sedesDetalle && usr.sedesDetalle.length > 0 ? (
                                usr.sedesDetalle.map(s => (
                                  <span key={s.id} className="badge badge-presencial" style={{ fontSize: '0.68rem' }}>
                                    {s.nombre}
                                  </span>
                                ))
                              ) : (
                                <span style={{ fontSize: '0.75rem', color: '#DC2626', fontWeight: 700 }}>
                                  Sin sedes asignadas
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${usr.activo !== false ? 'badge-confirmada' : 'badge-cancelada'}`}>
                            {usr.activo !== false ? 'Habilitado' : 'Deshabilitado'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {esSuper ? (
                              <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontStyle: 'italic', padding: '0.3rem 0.5rem' }}>
                                Protegido
                              </span>
                            ) : (
                              <>
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                                  onClick={() => abrirModalEditarAgente(usr)}
                                  title="Editar datos, rol o sedes"
                                >
                                  <Edit2 size={13} /> Editar
                                </button>
                                <button
                                  className={`btn ${usr.activo !== false ? 'btn-danger' : 'btn-secondary'}`}
                                  style={{
                                    padding: '0.35rem 0.65rem',
                                    fontSize: '0.75rem',
                                    ...(usr.activo === false ? { color: '#15803D', borderColor: '#BBF7D0', background: '#DCFCE7' } : {})
                                  }}
                                  onClick={() => toggleEstadoAgente(usr)}
                                  title={usr.activo !== false ? 'Deshabilitar acceso' : 'Habilitar acceso'}
                                  disabled={esActual}
                                >
                                  {usr.activo !== false ? 'Deshabilitar' : 'Habilitar'}
                                </button>
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem', color: '#991B1B' }}
                                  onClick={() => eliminarAgente(usr)}
                                  title="Eliminar usuario del sistema"
                                  disabled={esActual}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: CONTROL DE CITAS & AGENDA ESPECIALISTA (INFO SALUD) */}
      {/* ======================================================== */}
      {subTab === 'citas' && (
        <div className="card-panel">
          <div className="panel-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                <span style={{ fontSize: '0.72rem', background: '#DCFCE7', color: '#15803D', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                  SISTEMA DE GESTIÓN & ANEXO A INFO SALUD
                </span>
                {filtroFechaTipo !== 'todas' && (
                  <span style={{ fontSize: '0.72rem', background: '#E0F2FE', color: '#0369A1', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                    Filtro Activo: {filtroFechaTipo.toUpperCase()}
                  </span>
                )}
              </div>
              <h3 className="panel-title">
                <Calendar size={20} color="#028090" />
                Control de Citas & Agenda Especialista
              </h3>
              <p className="panel-subtitle">
                Gestione la programación interna de citas por especialista, filtre por días, visualice pausas médicas y exporte en Excel para anexar al sistema <b>Info Salud</b>.
              </p>
            </div>

            {/* Acciones de Exportación e Intercambio de Vistas */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ display: 'flex', background: '#F1F5F9', padding: '0.25rem', borderRadius: '8px' }}>
                <button
                  className={`btn ${vistaModoCitas === 'agenda' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', border: 'none' }}
                  onClick={() => setVistaModoCitas('agenda')}
                >
                  <Calendar size={14} /> Agenda Info Salud
                </button>
                <button
                  className={`btn ${vistaModoCitas === 'tabla' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', border: 'none' }}
                  onClick={() => setVistaModoCitas('tabla')}
                >
                  Tabla General
                </button>
              </div>

              <button
                className="btn btn-secondary"
                style={{ fontSize: '0.8rem', padding: '0.45rem 0.85rem' }}
                onClick={handleCopiarInfoSalud}
                title="Copiar datos tabulados para pegar directamente en hojas de cálculo o Info Salud"
              >
                {copiadoExitoso ? <CheckCircle2 size={15} color="#15803D" /> : <Copy size={15} />}
                {copiadoExitoso ? '¡Copiado!' : 'Copiar TSV'}
              </button>

              <button
                className="btn btn-accent"
                style={{ fontSize: '0.82rem', padding: '0.45rem 0.95rem', background: '#059669', borderColor: '#059669', color: 'white', fontWeight: 700 }}
                onClick={handleExportarExcel}
                title="Generar archivo .xlsx estructurado con duración exacta y horarios para Info Salud"
              >
                <FileSpreadsheet size={16} /> Exportar Excel Info Salud
              </button>
            </div>
          </div>

          {/* BARRA DE FILTRO POR DÍAS (Requerimiento Clave) */}
          <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '1.2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 800, color: '#0F172A' }}>
                <Filter size={16} color="#028090" /> Filtro por Días:
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  className={`btn ${filtroFechaTipo === 'todas' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem' }}
                  onClick={() => setFiltroFechaTipo('todas')}
                >
                  Todas las Fechas
                </button>
                <button
                  className={`btn ${filtroFechaTipo === 'hoy' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem' }}
                  onClick={() => setFiltroFechaTipo('hoy')}
                >
                  Hoy
                </button>
                <button
                  className={`btn ${filtroFechaTipo === 'manana' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem' }}
                  onClick={() => setFiltroFechaTipo('manana')}
                >
                  Mañana
                </button>
                <button
                  className={`btn ${filtroFechaTipo === 'semana' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem' }}
                  onClick={() => setFiltroFechaTipo('semana')}
                >
                  Próximos 7 Días
                </button>
                <button
                  className={`btn ${filtroFechaTipo === 'especifica' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem' }}
                  onClick={() => setFiltroFechaTipo('especifica')}
                >
                  Fecha Específica
                </button>

                {filtroFechaTipo === 'especifica' && (
                  <input
                    type="date"
                    className="form-input"
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.82rem', maxWidth: '160px', marginLeft: '0.4rem' }}
                    value={fechaFiltro}
                    onChange={e => setFechaFiltro(e.target.value)}
                  />
                )}
              </div>
            </div>

            {/* Filtros Secundarios: Especialista Médico (Buscador por Nombre), Especialidad, Sede, Canal, Estado y Búsqueda */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.6rem' }}>
              
              {/* FILTRO 1: ESPECIALISTA MÉDICO (Buscador interactivo por Nombre del Médico) */}
              <div ref={doctorSearchRef} style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <User size={13} color="#028090" />
                    <span>Especialista Médico:</span>
                  </label>
                  {(filtroMedico || busquedaMedicoTexto) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroMedico('');
                        setBusquedaMedicoTexto('');
                        setMostrarDropdownMedicos(false);
                      }}
                      style={{ fontSize: '0.7rem', color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                      title="Quitar filtro de médico"
                    >
                      <X size={12} /> Quitar
                    </button>
                  )}
                </div>

                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{
                      width: '100%',
                      fontSize: '0.82rem',
                      padding: '0.45rem 1.8rem 0.45rem 2rem',
                      borderColor: filtroMedico ? 'var(--brand-cyan)' : '#CBD5E1',
                      background: filtroMedico ? '#F0FDFA' : '#FFFFFF',
                      fontWeight: filtroMedico ? 700 : 500,
                      color: filtroMedico ? 'var(--brand-cyan-dark)' : '#0F172A'
                    }}
                    placeholder="Buscar médico por nombre..."
                    value={busquedaMedicoTexto}
                    onChange={e => {
                      setBusquedaMedicoTexto(e.target.value);
                      setMostrarDropdownMedicos(true);
                      if (!e.target.value.trim()) {
                        setFiltroMedico('');
                      }
                    }}
                    onFocus={() => setMostrarDropdownMedicos(true)}
                  />
                  <Search size={14} color="#64748B" style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                  {busquedaMedicoTexto && (
                    <button
                      type="button"
                      style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
                      onClick={() => {
                        setBusquedaMedicoTexto('');
                        setFiltroMedico('');
                        setMostrarDropdownMedicos(false);
                      }}
                      title="Limpiar búsqueda"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Dropdown flotante con lista de médicos filtrados en tiempo real por nombre */}
                {mostrarDropdownMedicos && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      maxHeight: '270px',
                      overflowY: 'auto',
                      background: '#FFFFFF',
                      border: '1.5px solid var(--brand-cyan)',
                      borderRadius: '8px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                      zIndex: 1000,
                      marginTop: '4px'
                    }}
                  >
                    <div
                      onClick={() => {
                        setFiltroMedico('');
                        setBusquedaMedicoTexto('');
                        setMostrarDropdownMedicos(false);
                      }}
                      style={{
                        padding: '0.5rem 0.75rem',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                        color: '#64748B',
                        borderBottom: '1px solid #E2E8F0',
                        fontWeight: !filtroMedico ? 700 : 500,
                        background: !filtroMedico ? '#F1F5F9' : '#FFFFFF'
                      }}
                    >
                      ● Todos los Médicos (Sin filtro específico)
                    </div>

                    {medicosFiltradosPorBusqueda.length === 0 ? (
                      <div style={{ padding: '0.8rem', fontSize: '0.78rem', color: '#94A3B8', textAlign: 'center' }}>
                        No se encontró ningún médico con ese nombre
                      </div>
                    ) : (
                      medicosFiltradosPorBusqueda.slice(0, 50).map(m => {
                        const isSelected = filtroMedico === m.id;
                        return (
                          <div
                            key={m.id}
                            onClick={() => {
                              setFiltroMedico(m.id);
                              setBusquedaMedicoTexto(m.nombre);
                              setMostrarDropdownMedicos(false);
                            }}
                            style={{
                              padding: '0.45rem 0.75rem',
                              cursor: 'pointer',
                              borderBottom: '1px solid #F8FAFC',
                              background: isSelected ? '#ECFDF5' : '#FFFFFF',
                              fontSize: '0.8rem',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}
                            onMouseEnter={e => e.currentTarget.style.background = isSelected ? '#D1FAE5' : '#F8FAFC'}
                            onMouseLeave={e => e.currentTarget.style.background = isSelected ? '#ECFDF5' : '#FFFFFF'}
                          >
                            <div>
                              <div style={{ fontWeight: 800, color: '#0F172A' }}>{m.nombre}</div>
                              <div style={{ fontSize: '0.7rem', color: '#64748B' }}>
                                {m.departamento || m.especialidadNombre} • {m.sedeNombre} ({m.consultorio})
                              </div>
                            </div>
                            <span style={{ fontSize: '0.68rem', background: '#E0F2FE', color: '#0369A1', padding: '0.12rem 0.4rem', borderRadius: '4px', fontWeight: 700 }}>
                              {m.duracionCitaMinutos || 30}m
                            </span>
                          </div>
                        );
                      })
                    )}
                    {medicosFiltradosPorBusqueda.length > 50 && (
                      <div style={{ padding: '0.4rem', fontSize: '0.7rem', color: '#64748B', textAlign: 'center', background: '#F8FAFC' }}>
                        Mostrando primeros 50 resultados. Escriba para filtrar con mayor precisión.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* FILTRO 2: ESPECIALIDAD MÉDICA */}
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                  Especialidad Médica:
                </label>
                <select
                  className="form-select"
                  style={{ width: '100%', fontSize: '0.82rem', padding: '0.45rem' }}
                  value={filtroEspecialidadCitas}
                  onChange={e => {
                    const nuevaEsp = e.target.value;
                    setFiltroEspecialidadCitas(nuevaEsp);
                    if (nuevaEsp && filtroMedico) {
                      const medAct = medicos.find(m => m.id === filtroMedico);
                      if (medAct && medAct.especialidadId !== nuevaEsp) {
                        setFiltroMedico('');
                        setBusquedaMedicoTexto('');
                      }
                    }
                  }}
                >
                  <option value="">Todas las Especialidades</option>
                  {especialidades.map(esp => (
                    <option key={esp.id} value={esp.id}>{esp.nombre}</option>
                  ))}
                </select>
              </div>

              {/* FILTRO 3: SEDE IPS */}
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                  Sede IPS:
                </label>
                <select
                  className="form-select"
                  style={{ width: '100%', fontSize: '0.82rem', padding: '0.45rem' }}
                  value={filtroSede}
                  onChange={e => setFiltroSede(e.target.value)}
                >
                  <option value="">Todas las Sedes</option>
                  {sedes.map(s => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              </div>

              {/* FILTRO 4: CANAL DE RESERVA */}
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                  Canal de Reserva:
                </label>
                <select
                  className="form-select"
                  style={{ width: '100%', fontSize: '0.82rem', padding: '0.45rem' }}
                  value={filtroCanal}
                  onChange={e => setFiltroCanal(e.target.value)}
                >
                  <option value="">Todos los Canales</option>
                  <option value="web">Canal Web</option>
                  <option value="presencial">Presencial (Sede)</option>
                </select>
              </div>

              {/* FILTRO 5: ESTADO DE LA CITA */}
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                  Estado de la Cita:
                </label>
                <select
                  className="form-select"
                  style={{ width: '100%', fontSize: '0.82rem', padding: '0.45rem' }}
                  value={filtroEstado}
                  onChange={e => setFiltroEstado(e.target.value)}
                >
                  <option value="">Todos los Estados</option>
                  <option value="confirmada">Confirmada</option>
                  <option value="en_sala">En Sala</option>
                  <option value="atendida">Atendida</option>
                  <option value="no_asistio">No Asistió</option>
                  <option value="llego_tarde">Llegó Tarde</option>
                  <option value="cancelada">Cancelada</option>
                </select>
              </div>

              {/* FILTRO 6: BÚSQUEDA GENERAL */}
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.2rem' }}>
                  Búsqueda Paciente / Radicado / Médico:
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Doc, paciente, radicado o médico..."
                  style={{ width: '100%', fontSize: '0.82rem', padding: '0.45rem' }}
                  value={busquedaDoc}
                  onChange={e => setBusquedaDoc(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* FICHA TÉCNICA DEL ESPECIALISTA (Si hay especialista filtrado) */}
          {(() => {
            const medSel = medicos.find(m => m.id === filtroMedico);
            if (!medSel) return null;
            const dur = medSel.duracionCitaMinutos || 30;
            const pausas = Array.isArray(medSel.pausas) ? medSel.pausas : [];

            return (
              <div
                style={{
                  background: 'linear-gradient(135deg, #F0FDFA 0%, #E6FFFA 100%)',
                  border: '1.5px solid #99F6E4',
                  borderRadius: '12px',
                  padding: '1rem 1.2rem',
                  marginBottom: '1.2rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#0F766E', color: 'white', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                      AGENDA INTERNA DEL ESPECIALISTA
                    </span>
                    <span style={{ fontSize: '0.8rem', color: '#0F766E', fontWeight: 700 }}>
                      {medSel.sedeNombre} — {medSel.consultorio}
                    </span>
                  </div>
                  <h4 style={{ fontSize: '1.15rem', color: '#134E4A', margin: '0.2rem 0' }}>
                    {medSel.nombre} <span style={{ fontSize: '0.9rem', color: '#047857', fontWeight: 600 }}>({medSel.departamento || medSel.especialidadNombre})</span>
                  </h4>
                  <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', fontSize: '0.78rem', color: '#115E59', marginTop: '0.4rem' }}>
                    <span><b>Jornada:</b> {medSel.horaInicio} - {medSel.horaFin}</span>
                    <span>
                      <b>Duración de Consulta:</b>{' '}
                      <span className="badge" style={{ background: dur === 30 ? '#E0F2FE' : '#FEF3C7', color: dur === 30 ? '#0369A1' : '#B45309', fontWeight: 800 }}>
                        <Clock size={11} style={{ marginRight: '0.2rem' }} />
                        {dur} min {dur === 30 ? '(Predeterminado)' : '(Configurado por Super Admin)'}
                      </span>
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {pausas.length === 0 ? (
                      <span style={{ fontSize: '0.75rem', color: '#0F766E', fontStyle: 'italic', background: 'white', padding: '0.3rem 0.6rem', borderRadius: '6px' }}>
                        Sin pausas de descanso programadas
                      </span>
                    ) : (
                      pausas.map(p => (
                        <span
                          key={p.id}
                          style={{
                            fontSize: '0.75rem',
                            background: '#FFFBEB',
                            color: '#92400E',
                            border: '1px solid #FCD34D',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '6px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                        >
                          <Coffee size={13} /> Pausa: {p.horaInicio} - {p.horaFin} ({p.motivo})
                        </span>
                      ))
                    )}
                  </div>

                  {isSuperAdmin && (
                    <button
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.35rem 0.7rem', color: '#B45309', borderColor: '#FDE68A', background: '#FFFBEB', fontWeight: 800 }}
                      onClick={() => abrirModalConfigurarPausas(medSel)}
                    >
                      <Sliders size={13} /> Ajustar Tiempos & Pausas del Especialista
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* VISTA 1: AGENDA ESPECIALISTA FORMATO INFO SALUD */}
          {vistaModoCitas === 'agenda' ? (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Horario (Inicio - Fin)</th>
                    <th>Radicado</th>
                    <th>Paciente (Info Salud)</th>
                    <th>Documento</th>
                    <th>Teléfono & EPS</th>
                    <th>Especialista & Consultorio</th>
                    <th>Sede</th>
                    <th>Canal</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    if (citasFiltradas.length === 0) {
                      return (
                        <tr>
                          <td colSpan="10" style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748B' }}>
                            <Calendar size={36} color="#CBD5E1" style={{ margin: '0 auto 0.8rem auto', display: 'block' }} />
                            <b>No hay citas programadas con los filtros seleccionados.</b>
                            <p style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '0.3rem' }}>
                              Pruebe cambiando el filtro por días (Hoy, Mañana, Esta Semana) o seleccionando otro especialista.
                            </p>
                          </td>
                        </tr>
                      );
                    }

                    // Renderizar las filas de citas calculando Hora Fin exacta basada en duracionCitaMinutos
                    return citasFiltradas.map(cita => {
                      const duracion = cita.duracionMinutos || cita.medico?.duracionCitaMinutos || 30;
                      const horaFinCalculada = calcularHoraFin(cita.hora, duracion);

                      return (
                        <tr key={cita.id}>
                          <td>
                            <div style={{ fontWeight: 800, color: '#0F172A', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <Clock size={14} color="#028090" />
                              {cita.hora} — {horaFinCalculada}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                              Fecha: <b>{cita.fecha}</b> ({duracion} min)
                            </div>
                          </td>
                          <td>
                            <span style={{ fontWeight: 800, fontFamily: 'monospace', color: '#028090', fontSize: '0.85rem' }}>
                              {cita.codigoCita}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>
                              {cita.pacienteNombres} {cita.pacienteApellidos}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                              {cita.motivoConsulta || 'Consulta médica especializada'}
                            </div>
                          </td>
                          <td>
                            <span className="badge badge-web" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                              {cita.pacienteTipoDoc} {cita.pacienteNumDoc}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.8rem', color: '#0F172A' }}>{cita.pacienteTelefono || 'Sin teléfono'}</div>
                            <div style={{ fontSize: '0.72rem', color: '#0369A1', fontWeight: 600 }}>{cita.pacienteEps || 'Particular'}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{cita.medico?.nombre || 'Especialista'}</div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                              {cita.especialidad?.nombre} • {cita.medico?.consultorio}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.8rem' }}>{cita.sede?.nombre}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748B' }}>{cita.sede?.ciudad}</div>
                          </td>
                          <td>
                            <span className={`badge ${cita.tipoAgendamiento === 'web' ? 'badge-web' : 'badge-presencial'}`}>
                              {cita.tipoAgendamiento}
                            </span>
                          </td>
                          <td>
                            <span className={`badge badge-${cita.estado}`}>
                              {cita.estado === 'no_asistio' ? 'No Asistió' :
                                cita.estado === 'llego_tarde' ? 'Llegó Tarde' :
                                  cita.estado === 'en_sala' ? 'En Sala' :
                                    cita.estado}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}
                              onClick={() => generarComprobantePDF(cita)}
                              title="Descargar comprobante PDF de la cita"
                            >
                              <FileDown size={14} /> PDF
                            </button>
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          ) : (
            /* VISTA 2: TABLA GENERAL COMPACTA */
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Radicado</th>
                    <th>Paciente</th>
                    <th>Especialidad</th>
                    <th>Profesional</th>
                    <th>Sede</th>
                    <th>Fecha & Hora</th>
                    <th>Duración</th>
                    <th>Canal</th>
                    <th>Estado</th>
                    <th>Comprobante</th>
                  </tr>
                </thead>
                <tbody>
                  {citasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan="10" style={{ textAlign: 'center', padding: '2rem', color: '#64748B' }}>
                        No se encontraron citas con los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    citasFiltradas.map(cita => {
                      const duracion = cita.duracionMinutos || cita.medico?.duracionCitaMinutos || 30;
                      return (
                        <tr key={cita.id}>
                          <td><b>{cita.codigoCita}</b></td>
                          <td>
                            <div>{cita.pacienteNombres} {cita.pacienteApellidos}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{cita.pacienteTipoDoc} {cita.pacienteNumDoc}</div>
                          </td>
                          <td>{cita.especialidad?.nombre}</td>
                          <td>{cita.medico?.nombre}</td>
                          <td>{cita.sede?.ciudad} - {cita.sede?.nombre}</td>
                          <td>
                            <b>{cita.fecha}</b> a las {cita.hora}
                          </td>
                          <td>
                            <span className="badge" style={{ background: '#F1F5F9', color: '#475569', fontSize: '0.72rem' }}>
                              {duracion} min
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${cita.tipoAgendamiento === 'web' ? 'badge-web' : 'badge-presencial'}`}>
                              {cita.tipoAgendamiento}
                            </span>
                          </td>
                          <td>
                            <span className={`badge badge-${cita.estado}`}>
                              {cita.estado === 'no_asistio' ? 'No Asistió' :
                                cita.estado === 'llego_tarde' ? 'Llegó Tarde' :
                                  cita.estado === 'en_sala' ? 'En Sala' :
                                    cita.estado}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}
                              onClick={() => generarComprobantePDF(cita)}
                              title="Descargar PDF oficial"
                            >
                              <FileDown size={14} /> PDF
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE DATOS CURIOSOS (PORTAL WEB) */}
      {/* ======================================================== */}
      {subTab === 'curiosos' && (
        <div>
          <div className="card-panel" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0, fontWeight: 800 }}>
                  Gestor de Datos Curiosos & Cápsulas de Salud
                </h3>
                <p style={{ color: '#64748B', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
                  Publique infografías médicas y videos educativos (YouTube, Shorts o videos directos) que alimentan la portada de la web.
                </p>
              </div>

              <button
                className="btn btn-accent"
                onClick={abrirModalNuevoCurioso}
                style={{ background: 'var(--brand-green-dark)', borderColor: 'var(--brand-green)', color: 'white', fontWeight: 700 }}
              >
                <Plus size={16} /> Publicar Nuevo Dato Curioso
              </button>
            </div>
          </div>

          {datosCuriosos.length === 0 ? (
            <div className="card-panel" style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}>
              <BookOpen size={40} color="var(--brand-cyan)" style={{ margin: '0 auto 1rem auto' }} />
              <h4>No hay datos curiosos registrados</h4>
              <p style={{ fontSize: '0.85rem' }}>Haga clic en "Publicar Nuevo Dato Curioso" para agregar el primero.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '1.2rem' }}>
              {datosCuriosos.map(item => (
                <div
                  key={item.id}
                  className="card-panel"
                  style={{
                    padding: '1.2rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderLeft: `4px solid ${item.tipoMedia === 'video' ? 'var(--brand-green)' : 'var(--brand-cyan)'}`,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.6rem' }}>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '4px',
                          background: item.tipoMedia === 'video' ? '#F0F9E6' : '#EBF7F9',
                          color: item.tipoMedia === 'video' ? 'var(--brand-green-dark)' : 'var(--brand-cyan-dark)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}
                      >
                        {item.tipoMedia === 'video' ? <Video size={12} /> : <ImageIcon size={12} />}
                        <span>{item.tipoMedia === 'video' ? 'Video' : 'Imagen'}</span>
                      </span>

                      <div style={{ display: 'flex', gap: '0.3rem' }}>
                        {item.destacado && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, background: '#FEF3C7', color: '#92400E', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                            Destacado
                          </span>
                        )}
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, background: item.activo !== false ? '#DCFCE7' : '#FEE2E2', color: item.activo !== false ? '#166534' : '#991B1B', padding: '0.15rem 0.45rem', borderRadius: '4px' }}>
                          {item.activo !== false ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                    </div>

                    <h4 style={{ fontSize: '1rem', color: '#0F172A', fontWeight: 700, marginBottom: '0.4rem', lineHeight: 1.4 }}>
                      {item.titulo}
                    </h4>

                    <div style={{ fontSize: '0.75rem', color: 'var(--brand-cyan-dark)', fontWeight: 700, marginBottom: '0.5rem' }}>
                      Categoría: {item.categoria}
                    </div>

                    <p style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5, marginBottom: '0.8rem', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {item.descripcion}
                    </p>

                    <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginBottom: '0.8rem' }}>
                      <b>URL Medio:</b> <span style={{ wordBreak: 'break-all' }}>{item.urlMedia}</span>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '0.8rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                      onClick={() => abrirModalEditarCurioso(item)}
                    >
                      <Edit2 size={13} /> Editar
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem', color: '#DC2626', borderColor: '#FECACA' }}
                      onClick={() => eliminarCurioso(item)}
                    >
                      <Trash2 size={13} /> Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE GALERÍA MULTIMEDIA (PORTAL WEB) */}
      {/* ======================================================== */}
      {subTab === 'galeria' && (
        <div>
          <div className="card-panel" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0, fontWeight: 800 }}>
                  Gestor de Galería Multimedia
                </h3>
                <p style={{ color: '#64748B', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>
                  Administre las fotografías y videos cortos (cápsulas de 30-60 segundos) que se exhiben en el portal institucional.
                </p>
              </div>

              <button
                className="btn btn-accent"
                onClick={abrirModalNuevaGaleria}
                style={{ background: '#EF5E95', borderColor: '#EF5E95', color: 'white', fontWeight: 700 }}
              >
                <Plus size={16} /> Agregar Elemento a Galería
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: '1rem' }}>
            {galeriaItems.map(item => (
              <div
                key={item.id}
                className="card-panel"
                style={{
                  padding: 0,
                  overflow: 'hidden',
                  borderRadius: '14px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                  display: 'flex',
                  flexDirection: 'column'
                }}
              >
                <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%', background: '#0F172A' }}>
                  {item.tipoMedia === 'video' ? (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', flexDirection: 'column', gap: '0.4rem' }}>
                      <Video size={36} color="#EF5E95" />
                      <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>Video Corto {item.duracion ? `(${item.duracion})` : ''}</span>
                    </div>
                  ) : (
                    <img
                      src={item.urlMedia}
                      alt={item.titulo}
                      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}

                  <span
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      background: 'rgba(15, 23, 42, 0.85)',
                      color: '#FFFFFF',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      padding: '0.2rem 0.5rem',
                      borderRadius: '4px'
                    }}
                  >
                    {item.categoria}
                  </span>
                </div>

                <div style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                  <div>
                    <h4 style={{ fontSize: '0.95rem', color: '#0F172A', fontWeight: 700, margin: '0 0 0.4rem 0' }}>
                      {item.titulo}
                    </h4>
                    {item.descripcion && (
                      <p style={{ fontSize: '0.8rem', color: '#64748B', lineHeight: 1.5, margin: '0 0 0.6rem 0' }}>
                        {item.descripcion}
                      </p>
                    )}
                  </div>

                  <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '0.6rem', display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}
                      onClick={() => abrirModalEditarGaleria(item)}
                    >
                      <Edit2 size={12} /> Editar
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem', color: '#DC2626', borderColor: '#FECACA' }}
                      onClick={() => eliminarGaleria(item)}
                    >
                      <Trash2 size={12} /> Eliminar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBPESTAÑA: GESTIÓN DE BANDEJA DE PQRS (PORTAL WEB) */}
      {/* ======================================================== */}
      {subTab === 'pqrs' && (
        <div>
          {/* Métricas Rápidas de PQRS */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="card-panel" style={{ padding: '1.2rem', borderLeft: '4px solid #D97706' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>Total Solicitudes</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0F172A' }}>{pqrsList.length}</div>
            </div>

            <div className="card-panel" style={{ padding: '1.2rem', borderLeft: '4px solid #F59E0B' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>Radicadas (Nuevas)</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#D97706' }}>
                {pqrsList.filter(p => p.estado === 'Radicado').length}
              </div>
            </div>

            <div className="card-panel" style={{ padding: '1.2rem', borderLeft: '4px solid #0284C7' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>En Trámite de Auditoría</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0284C7' }}>
                {pqrsList.filter(p => p.estado === 'En trámite').length}
              </div>
            </div>

            <div className="card-panel" style={{ padding: '1.2rem', borderLeft: '4px solid #10B981' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>Respondidas Formalmente</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10B981' }}>
                {pqrsList.filter(p => p.estado === 'Respondido').length}
              </div>
            </div>
          </div>

          {/* Barra de Filtros y Búsqueda */}
          <div className="card-panel" style={{ padding: '1.2rem', marginBottom: '1.2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: 1, minWidth: '260px' }}>
                <Search size={16} color="#64748B" />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Buscar por radicado, documento o nombre del solicitante..."
                  value={busquedaPqrsAdmin}
                  onChange={e => setBusquedaPqrsAdmin(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {['todos', 'Radicado', 'En trámite', 'Respondido', 'Cerrado'].map(st => (
                  <button
                    key={st}
                    onClick={() => setFiltroEstadoPqrs(st)}
                    style={{
                      padding: '0.4rem 0.8rem',
                      fontSize: '0.75rem',
                      borderRadius: '8px',
                      border: filtroEstadoPqrs === st ? '1px solid var(--brand-cyan)' : '1px solid #CBD5E1',
                      background: filtroEstadoPqrs === st ? 'var(--brand-cyan-light)' : '#FFFFFF',
                      color: filtroEstadoPqrs === st ? 'var(--brand-cyan-dark)' : '#475569',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {st === 'todos' ? 'Todos los Estados' : st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Listado de PQRS */}
          {pqrsList.length === 0 ? (
            <div className="card-panel" style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}>
              <FileText size={40} color="#D97706" style={{ margin: '0 auto 1rem auto' }} />
              <p>No se han radicado solicitudes de PQRS en el sistema.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {pqrsList
                .filter(p => {
                  if (filtroEstadoPqrs !== 'todos' && p.estado !== filtroEstadoPqrs) return false;
                  if (!busquedaPqrsAdmin.trim()) return true;
                  const q = busquedaPqrsAdmin.toLowerCase();
                  return (
                    (p.radicado && p.radicado.toLowerCase().includes(q)) ||
                    (p.numeroDocumento && p.numeroDocumento.toLowerCase().includes(q)) ||
                    (p.nombreCompleto && p.nombreCompleto.toLowerCase().includes(q)) ||
                    (p.asunto && p.asunto.toLowerCase().includes(q))
                  );
                })
                .map(pqrs => {
                  const colorEstado =
                    pqrs.estado === 'Respondido' ? '#10B981' :
                    pqrs.estado === 'En trámite' ? '#0284C7' :
                    pqrs.estado === 'Cerrado' ? '#64748B' : '#D97706';

                  return (
                    <div
                      key={pqrs.id}
                      className="card-panel"
                      style={{
                        padding: '1.4rem',
                        borderLeft: `5px solid ${colorEstado}`,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '0.8rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.2rem' }}>
                            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--brand-cyan-dark)' }}>
                              {pqrs.radicado}
                            </span>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#F1F5F9', color: '#334155', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                              {pqrs.tipo}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                              Radicado el {new Date(pqrs.fechaRadicado).toLocaleDateString()}
                            </span>
                          </div>
                          <h4 style={{ fontSize: '1.05rem', color: '#0F172A', margin: 0, fontWeight: 700 }}>
                            {pqrs.asunto}
                          </h4>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span
                            style={{
                              background: `${colorEstado}15`,
                              color: colorEstado,
                              border: `1px solid ${colorEstado}`,
                              padding: '0.25rem 0.75rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 800
                            }}
                          >
                            {pqrs.estado}
                          </span>

                          <button
                            className="btn btn-primary"
                            style={{ padding: '0.4rem 0.9rem', fontSize: '0.78rem', background: '#D97706', borderColor: '#D97706' }}
                            onClick={() => abrirModalResponderPqrs(pqrs)}
                          >
                            <Send size={13} /> Gestionar / Responder
                          </button>

                          {isSuperAdmin && (
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.4rem 0.6rem', fontSize: '0.75rem', color: '#DC2626', borderColor: '#FECACA' }}
                              onClick={() => eliminarPqrs(pqrs)}
                              title="Eliminar PQRS (Super Admin)"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      <p style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.6, marginBottom: '0.8rem' }}>
                        <b>Hechos / Descripción:</b> {pqrs.descripcion}
                      </p>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem', fontSize: '0.75rem', color: '#64748B', borderTop: '1px solid #F1F5F9', paddingTop: '0.6rem' }}>
                        <div><b>Solicitante:</b> {pqrs.nombreCompleto} ({pqrs.tipoDocumento} {pqrs.numeroDocumento})</div>
                        <div><b>Correo:</b> {pqrs.email || 'No registrado'}</div>
                        <div><b>Teléfono:</b> {pqrs.telefono}</div>
                        <div><b>Servicio:</b> {pqrs.servicio}</div>
                      </div>

                      {/* Documentos de prueba adjuntos */}
                      {pqrs.adjuntos && pqrs.adjuntos.length > 0 && (
                        <div style={{ marginTop: '0.8rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.65rem 0.8rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                            <Paperclip size={13} color="var(--brand-cyan-dark)" />
                            <span>Documentos y Pruebas Adjuntas ({pqrs.adjuntos.length}):</span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            {pqrs.adjuntos.map((adj, i) => (
                              <a
                                key={adj.id || i}
                                href={adj.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  background: '#FFFFFF',
                                  border: '1px solid #CBD5E1',
                                  borderRadius: '6px',
                                  padding: '0.25rem 0.55rem',
                                  fontSize: '0.72rem',
                                  color: '#0F172A',
                                  textDecoration: 'none',
                                  fontWeight: 600
                                }}
                              >
                                <FileText size={12} color="var(--brand-cyan-dark)" />
                                <span>{adj.nombreOriginal}</span>
                                {adj.tamanoBytes && <span style={{ color: '#94A3B8', fontSize: '0.66rem' }}>({formatearTamanoBytes(adj.tamanoBytes)})</span>}
                                <ExternalLink size={11} color="#64748B" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {pqrs.respuestaOficial && (
                        <div style={{ marginTop: '0.9rem', background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: '8px', padding: '0.8rem', fontSize: '0.82rem' }}>
                          <div style={{ fontWeight: 800, color: '#166534', marginBottom: '0.2rem' }}>
                            Respuesta Oficial Emitida:
                          </div>
                          <div style={{ color: '#14532D', lineHeight: 1.5 }}>{pqrs.respuestaOficial}</div>
                          {pqrs.fechaRespuesta && (
                            <div style={{ fontSize: '0.7rem', color: '#15803D', marginTop: '0.4rem' }}>
                              Fecha respuesta: {new Date(pqrs.fechaRespuesta).toLocaleString()} por {pqrs.atendidoPor}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREAR / EDITAR SEDE */}
      {/* ======================================================== */}
      {modalSedeAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <h3 style={{ fontSize: '1.3rem', color: '#0F172A' }}>
                {sedeEnEdicion ? 'Editar Información de Sede' : 'Registrar Nueva Sede IPS ARCAL'}
              </h3>
              <button
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
                onClick={() => setModalSedeAbierto(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarSede}>
              <div className="form-grid">
                <div className="form-group full-width">
                  <label className="form-label">Nombre Oficial de la Sede *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formSede.nombre}
                    onChange={e => setFormSede({ ...formSede, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Código Único (Ej: BOG-NORTE) *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formSede.codigo}
                    onChange={e => setFormSede({ ...formSede, codigo: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Ciudad *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formSede.ciudad}
                    onChange={e => setFormSede({ ...formSede, ciudad: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Dirección Completa *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formSede.direccion}
                    onChange={e => setFormSede({ ...formSede, direccion: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Teléfonos de Contacto</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formSede.telefono}
                    onChange={e => setFormSede({ ...formSede, telefono: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">WhatsApp / PBX Adicional (Web)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: (604) 604 8956 / +57 310..."
                    value={formSede.whatsapp || ''}
                    onChange={e => setFormSede({ ...formSede, whatsapp: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Correo Electrónico de Sede</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="sede@arcal.com.co"
                    value={formSede.email || ''}
                    onChange={e => setFormSede({ ...formSede, email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Número de Consultorios</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formSede.consultorios}
                    onChange={e => setFormSede({ ...formSede, consultorios: e.target.value })}
                    min="1"
                    max="50"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Color de Tarjeta en Página Web</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    {['#36B0C1', '#EF5E95', '#0284C7', '#99c85d', '#D97706'].map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setFormSede({ ...formSede, colorPortal: color })}
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '6px',
                          background: color,
                          border: (formSede.colorPortal || '#36B0C1') === color ? '2.5px solid #0F172A' : '1px solid #CBD5E1',
                          cursor: 'pointer',
                          padding: 0
                        }}
                        title={`Seleccionar color ${color}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={formSede.colorPortal || '#36B0C1'}
                      onChange={e => setFormSede({ ...formSede, colorPortal: e.target.value })}
                      style={{ width: '34px', height: '30px', border: '1px solid #CBD5E1', borderRadius: '6px', cursor: 'pointer', padding: '2px' }}
                      title="Color personalizado"
                    />
                  </div>
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Horario de Atención</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formSede.horarioAtencion}
                    onChange={e => setFormSede({ ...formSede, horarioAtencion: e.target.value })}
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Resumen de Servicios (Visible en Página Web)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Consulta médica especializada, ecografía y apoyo diagnóstico"
                    value={formSede.descripcionWeb || ''}
                    onChange={e => setFormSede({ ...formSede, descripcionWeb: e.target.value })}
                  />
                </div>

                <div className="form-group full-width" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.75rem 0.9rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={formSede.mostrarEnWeb !== false}
                      onChange={e => setFormSede({ ...formSede, mostrarEnWeb: e.target.checked })}
                    />
                    <span>Mostrar esta sede públicamente en la Página Web y en el Footer</span>
                  </label>
                </div>

                <div className="form-group full-width" style={{ marginTop: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <label className="form-label" style={{ margin: 0, fontWeight: 700 }}>
                      Especialidades Médicas Habilitadas para esta Sede:
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        style={{ fontSize: '0.72rem', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '0.2rem 0.5rem', cursor: 'pointer', color: '#0F172A' }}
                        onClick={() => setFormSede(prev => ({ ...prev, especialidadesHabilitadas: especialidades.map(e => e.id) }))}
                      >
                        Habilitar todas
                      </button>
                      <button
                        type="button"
                        style={{ fontSize: '0.72rem', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '4px', padding: '0.2rem 0.5rem', cursor: 'pointer', color: '#0F172A' }}
                        onClick={() => setFormSede(prev => ({ ...prev, especialidadesHabilitadas: [] }))}
                      >
                        Desmarcar todas
                      </button>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: '#64748B', marginTop: 0, marginBottom: '0.8rem' }}>
                    Active únicamente las especialidades que funcionarán en esta sede física. Las especialidades no marcadas se ocultarán automáticamente tanto en el portal web de pacientes como en la taquilla presencial.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '0.5rem', maxHeight: '180px', overflowY: 'auto', padding: '0.8rem', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    {especialidades.map(esp => {
                      const isChecked = formSede.especialidadesHabilitadas?.includes(esp.id);
                      return (
                        <label
                          key={esp.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                            padding: '0.45rem 0.6rem',
                            borderRadius: '6px',
                            background: isChecked ? '#EFF6FF' : '#FFFFFF',
                            border: isChecked ? '1px solid #93C5FD' : '1px solid #E2E8F0',
                            fontWeight: isChecked ? 600 : 400,
                            color: isChecked ? '#1E40AF' : '#334155'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={!!isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setFormSede(prev => {
                                const current = prev.especialidadesHabilitadas || [];
                                const updated = checked
                                  ? [...current, esp.id]
                                  : current.filter(id => id !== esp.id);
                                return { ...prev, especialidadesHabilitadas: updated };
                              });
                            }}
                          />
                          <span>{esp.nombre}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1.8rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalSedeAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent">
                  Guardar Sede
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: REGISTRAR / EDITAR ESPECIALIDAD O PROCEDIMIENTO */}
      {/* ======================================================== */}
      {modalEspecialidadAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ background: '#E0F2FE', color: '#028090', padding: '0.5rem', borderRadius: '10px' }}>
                  <Stethoscope size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', color: '#0F172A', fontWeight: 800, margin: 0 }}>
                    {especialidadEnEdicion ? 'Editar Especialidad / Procedimiento' : 'Registrar Nueva Especialidad o Procedimiento'}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: '#64748B', margin: 0 }}>
                    {especialidadEnEdicion ? `Actualice los datos y recomendaciones de ${especialidadEnEdicion.nombre}` : 'Ingrese los datos del nuevo servicio médico habilitado'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
                onClick={() => {
                  setModalEspecialidadAbierto(false);
                  setEspecialidadEnEdicion(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarEspecialidad}>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">Nombre del Servicio / Especialidad *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="Ej: Ginecología, Ecografía Obstétrica, Medicina Interna..."
                  value={formEspecialidad.nombre}
                  onChange={e => setFormEspecialidad({ ...formEspecialidad, nombre: e.target.value })}
                />
              </div>

              <div className="form-grid-2col">
                <div className="form-group">
                  <label className="form-label">Código o CUPS</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: GIN, 881112, ECO-01..."
                    value={formEspecialidad.codigo}
                    onChange={e => setFormEspecialidad({ ...formEspecialidad, codigo: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Duración Cita (Minutos) *</label>
                  <select
                    className="form-select"
                    value={formEspecialidad.duracionMinutos}
                    onChange={e => setFormEspecialidad({ ...formEspecialidad, duracionMinutos: parseInt(e.target.value, 10) })}
                  >
                    <option value={15}>15 minutos</option>
                    <option value={20}>20 minutos</option>
                    <option value={30}>30 minutos (Estándar)</option>
                    <option value={40}>40 minutos</option>
                    <option value={45}>45 minutos</option>
                    <option value={60}>60 minutos (1 hora)</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">Tipo de Servicio</label>
                <select
                  className="form-select"
                  value={formEspecialidad.esConsulta ? 'consulta' : 'procedimiento'}
                  onChange={e => setFormEspecialidad({ ...formEspecialidad, esConsulta: e.target.value === 'consulta' })}
                >
                  <option value="consulta">Consulta Médica</option>
                  <option value="procedimiento">Procedimiento / Imagen</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Departamentos Clínicos donde está inscrito este servicio</span>
                  <span style={{ fontSize: '0.72rem', color: '#0369A1', fontWeight: 700 }}>
                    {(formEspecialidad.departamentos || []).length} seleccionado(s)
                  </span>
                </label>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 160px), 1fr))',
                  gap: '0.4rem',
                  maxHeight: '150px',
                  overflowY: 'auto',
                  padding: '0.7rem',
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px'
                }}>
                  {departamentosUnicos.map(dep => {
                    const checked = (formEspecialidad.departamentos || []).includes(dep);
                    return (
                      <label
                        key={dep}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          fontSize: '0.78rem',
                          fontWeight: checked ? 700 : 500,
                          color: checked ? '#0F172A' : '#475569',
                          background: checked ? '#E0F2FE' : '#FFFFFF',
                          border: `1px solid ${checked ? 'var(--brand-cyan)' : '#E2E8F0'}`,
                          padding: '0.35rem 0.55rem',
                          borderRadius: '7px',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDepartamentoEnEspecialidad(dep)}
                          style={{ width: '14px', height: '14px', cursor: 'pointer' }}
                        />
                        <span>{dep}</span>
                      </label>
                    );
                  })}
                </div>
                <p style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.3rem', marginBottom: 0 }}>
                  Puede marcar uno o varios departamentos, o desmarcar todos para dejar el servicio sin departamento asignado.
                </p>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">Descripción Informativa</label>
                <textarea
                  className="form-textarea"
                  rows="2"
                  placeholder="Breve resumen del servicio médico para conocimiento del paciente..."
                  value={formEspecialidad.descripcion}
                  onChange={e => setFormEspecialidad({ ...formEspecialidad, descripcion: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Recomendaciones Preparatorias (PDF)</span>
                  <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 'normal' }}>Una instrucción por línea</span>
                </label>
                <textarea
                  className="form-textarea"
                  rows="4"
                  placeholder="Ej:&#10;Presentarse con 8 horas de ayuno.&#10;Traer orden médica autorizada y documento de identidad.&#10;Llegar 15 minutos antes de la hora fijada."
                  value={formEspecialidad.recomendaciones}
                  onChange={e => setFormEspecialidad({ ...formEspecialidad, recomendaciones: e.target.value })}
                />
                <p style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.3rem' }}>
                  Estas pautas se imprimirán en el comprobante oficial en PDF que recibe el paciente al agendar su cita.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.2rem', padding: '0.65rem 0.8rem', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <input
                  type="checkbox"
                  id="especialidadActivaCheckbox"
                  checked={formEspecialidad.activa}
                  onChange={e => setFormEspecialidad({ ...formEspecialidad, activa: e.target.checked })}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="especialidadActivaCheckbox" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  Especialidad Activa (habilitada para agendamiento de citas)
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setModalEspecialidadAbierto(false);
                    setEspecialidadEnEdicion(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Check size={16} /> {especialidadEnEdicion ? 'Actualizar Especialidad' : 'Guardar Especialidad'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREAR / GESTIONAR SERVICIOS INSCRITOS DEL DEPARTAMENTO */}
      {/* ======================================================== */}
      {modalDepartamentoAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '780px', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ background: '#E0F2FE', color: '#028090', padding: '0.5rem', borderRadius: '10px' }}>
                  <Layers size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', color: '#0F172A', fontWeight: 800, margin: 0 }}>
                    {departamentoEnEdicion ? `Gestionar Departamento: ${departamentoEnEdicion.nombre}` : 'Crear Nuevo Departamento Clínico'}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: '#64748B', margin: 0 }}>
                    Ponga o quite los servicios inscritos que atenderán los doctores asignados a este departamento.
                  </p>
                </div>
              </div>
              <button
                type="button"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
                onClick={() => {
                  setModalDepartamentoAbierto(false);
                  setDepartamentoEnEdicion(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarDepartamento}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '1rem', alignItems: 'end', marginBottom: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Nombre del Departamento Clínico *</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder="Ej: Cardiología, Imágenes Diagnósticas, Medicina Interna..."
                    value={formDepartamento.nombre}
                    onChange={e => setFormDepartamento({ ...formDepartamento, nombre: e.target.value })}
                  />
                </div>

                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.62rem 0.85rem',
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: '#334155',
                  cursor: 'pointer'
                }}>
                  <input
                    type="checkbox"
                    checked={formDepartamento.activo !== false}
                    onChange={e => setFormDepartamento({ ...formDepartamento, activo: e.target.checked })}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  <span>Departamento Activo</span>
                </label>
              </div>

              {departamentoEnEdicion && (() => {
                const medicosDepto = medicos.filter(m => m.departamento === departamentoEnEdicion.nombre);
                return (
                  <div style={{
                    background: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    borderRadius: '10px',
                    padding: '0.7rem 0.9rem',
                    marginBottom: '1rem',
                    fontSize: '0.8rem',
                    color: '#166534',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem'
                  }}>
                    <Users size={16} />
                    <span>
                      Este departamento tiene actualmente <b>{medicosDepto.length} médico(s) asignado(s)</b>. Al guardar, dichos especialistas pasarán a atender exactamente los <b>{formDepartamento.serviciosIds.length} servicio(s) marcado(s)</b> aquí.
                    </span>
                  </div>
                );
              })()}

              {/* Buscador y filtros de servicios inscritos */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '0.9rem', marginBottom: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.7rem' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0F172A' }}>
                    Servicios Inscritos ({formDepartamento.serviciosIds.length} seleccionados de {especialidades.length})
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {(() => {
                      const q = busquedaServicioDepto.toLowerCase().trim();
                      const visibles = especialidades.filter(esp => {
                        const inscrito = formDepartamento.serviciosIds.includes(esp.id);
                        const depsEsp = obtenerDepsEsp(esp);
                        if (filtroServicioDepto === 'inscritos' && !inscrito) return false;
                        if (filtroServicioDepto === 'disponibles' && inscrito) return false;
                        if (filtroServicioDepto === 'sin_departamento' && depsEsp.length > 0) return false;
                        if (q) {
                          return (esp.nombre || '').toLowerCase().includes(q) ||
                            (esp.codigo || '').toLowerCase().includes(q) ||
                            depsEsp.some(d => d.toLowerCase().includes(q));
                        }
                        return true;
                      });
                      const idsVisibles = visibles.map(v => v.id);

                      return (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ fontSize: '0.72rem', padding: '0.28rem 0.6rem' }}
                            onClick={() => setFormDepartamento(prev => ({
                              ...prev,
                              serviciosIds: [...new Set([...prev.serviciosIds, ...idsVisibles])]
                            }))}
                          >
                            Marcar visibles ({visibles.length})
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ fontSize: '0.72rem', padding: '0.28rem 0.6rem', color: '#DC2626', borderColor: '#FECACA', background: '#FEF2F2' }}
                            onClick={() => setFormDepartamento(prev => ({
                              ...prev,
                              serviciosIds: prev.serviciosIds.filter(id => !idsVisibles.includes(id))
                            }))}
                          >
                            Quitar visibles
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div style={{ position: 'relative', marginBottom: '0.65rem' }}>
                  <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '2.2rem', fontSize: '0.84rem' }}
                    placeholder="Buscar servicio por nombre, código CUPS o departamento actual..."
                    value={busquedaServicioDepto}
                    onChange={e => setBusquedaServicioDepto(e.target.value)}
                  />
                  {busquedaServicioDepto && (
                    <button
                      type="button"
                      onClick={() => setBusquedaServicioDepto('')}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                  {[
                    { id: 'todos', label: `Todos (${especialidades.length})` },
                    { id: 'inscritos', label: `Inscritos aquí (${formDepartamento.serviciosIds.length})` },
                    { id: 'disponibles', label: `No inscritos (${especialidades.length - formDepartamento.serviciosIds.length})` },
                    { id: 'sin_departamento', label: `Sin departamento (${especialidades.filter(e => obtenerDepsEsp(e).length === 0).length})` }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`btn ${filtroServicioDepto === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.74rem', padding: '0.28rem 0.65rem' }}
                      onClick={() => setFiltroServicioDepto(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Lista seleccionable de servicios */}
                <div style={{
                  maxHeight: '300px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  paddingRight: '0.2rem'
                }}>
                  {(() => {
                    const q = busquedaServicioDepto.toLowerCase().trim();
                    const nombreActualRef = departamentoEnEdicion?.nombre || formDepartamento.nombre.trim();
                    const listaFiltrada = especialidades.filter(esp => {
                      const inscrito = formDepartamento.serviciosIds.includes(esp.id);
                      const depsEsp = obtenerDepsEsp(esp);
                      if (filtroServicioDepto === 'inscritos' && !inscrito) return false;
                      if (filtroServicioDepto === 'disponibles' && inscrito) return false;
                      if (filtroServicioDepto === 'sin_departamento' && depsEsp.length > 0) return false;
                      if (q) {
                        return (esp.nombre || '').toLowerCase().includes(q) ||
                          (esp.codigo || '').toLowerCase().includes(q) ||
                          depsEsp.some(d => d.toLowerCase().includes(q));
                      }
                      return true;
                    });

                    if (listaFiltrada.length === 0) {
                      return (
                        <div style={{ textAlign: 'center', padding: '1.8rem 1rem', color: '#64748B', fontSize: '0.82rem' }}>
                          No hay servicios que coincidan con el filtro actual.
                        </div>
                      );
                    }

                    return listaFiltrada.map(esp => {
                      const inscrito = formDepartamento.serviciosIds.includes(esp.id);
                      const otrosDeps = obtenerDepsEsp(esp).filter(d => d !== nombreActualRef);

                      return (
                        <label
                          key={esp.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            padding: '0.55rem 0.75rem',
                            borderRadius: '9px',
                            border: `1.5px solid ${inscrito ? 'var(--brand-cyan)' : '#E2E8F0'}`,
                            background: inscrito ? '#F0F9FF' : '#FFFFFF',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                            <input
                              type="checkbox"
                              checked={inscrito}
                              onChange={() => toggleServicioEnDepartamento(esp.id)}
                              style={{ width: '16px', height: '16px', cursor: 'pointer', flexShrink: 0 }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '0.83rem', fontWeight: 700, color: '#0F172A' }}>
                                {esp.nombre}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0369A1', background: '#E0F2FE', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                                  {esp.codigo}
                                </span>
                                <span style={{ fontSize: '0.7rem', color: '#64748B' }}>
                                  {esp.duracionMinutos} min
                                </span>
                                {otrosDeps.length > 0 && (
                                  <span style={{ fontSize: '0.7rem', color: '#475569', background: '#F1F5F9', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                                    También en: {otrosDeps.join(', ')}
                                  </span>
                                )}
                                {otrosDeps.length === 0 && !inscrito && obtenerDepsEsp(esp).length === 0 && (
                                  <span style={{ fontSize: '0.7rem', color: '#92400E', background: '#FEF3C7', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 600 }}>
                                    Sin departamento
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            padding: '0.2rem 0.55rem',
                            borderRadius: '6px',
                            flexShrink: 0,
                            background: inscrito ? '#DCFCE7' : '#F1F5F9',
                            color: inscrito ? '#166534' : '#64748B'
                          }}>
                            {inscrito ? 'Inscrito' : 'No inscrito'}
                          </span>
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Opción para mover vs compartir */}
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                padding: '0.65rem 0.85rem',
                background: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: '9px',
                fontSize: '0.78rem',
                color: '#92400E',
                cursor: 'pointer',
                marginBottom: '1.1rem'
              }}>
                <input
                  type="checkbox"
                  checked={formDepartamento.moverServicios === true}
                  onChange={e => setFormDepartamento({ ...formDepartamento, moverServicios: e.target.checked })}
                  style={{ width: '15px', height: '15px', cursor: 'pointer' }}
                />
                <span>
                  <b>Mover exclusivamente a este departamento:</b> si marca esta casilla, los servicios seleccionados se quitarán automáticamente de cualquier otro departamento al que pertenecían. Si se deja desmarcada, se comparten sin quitarlos de otros departamentos.
                </span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setModalDepartamentoAbierto(false);
                    setDepartamentoEnEdicion(null);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-accent"
                  disabled={guardandoDepartamento}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Check size={16} /> {guardandoDepartamento ? 'Guardando...' : (departamentoEnEdicion ? 'Guardar Cambios del Departamento' : 'Crear Departamento')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: REGISTRAR / EDITAR MÉDICO */}
      {/* ======================================================== */}
      {modalMedicoAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <h3 style={{ fontSize: '1.3rem', color: '#0F172A' }}>
                {medicoEnEdicion ? 'Editar Profesional Especialista' : 'Registrar Nuevo Profesional Médico'}
              </h3>
              <button
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
                onClick={() => setModalMedicoAbierto(false)}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '1.2rem' }}>
              Asigne la sede física de atención, especialidad médica y franja horaria. El sistema generará automáticamente los bloques de citas para los pacientes.
            </p>

            <form onSubmit={guardarMedico}>
              <div className="form-grid">
                <div className="form-group full-width">
                  <label className="form-label">Nombre Completo del Especialista *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Dr. Santiago Barrientos Morales"
                    value={formMedico.nombre}
                    onChange={e => setFormMedico({ ...formMedico, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Registro Médico / Tarjeta Profesional</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: RM-819203-BOG"
                    value={formMedico.registroMedico}
                    onChange={e => setFormMedico({ ...formMedico, registroMedico: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Consultorio Asignado</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Cons. 402-A"
                    value={formMedico.consultorio}
                    onChange={e => setFormMedico({ ...formMedico, consultorio: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Departamento Clínico (REPS) *</label>
                  <select
                    className="form-select"
                    value={formMedico.departamento}
                    onChange={e => setFormMedico({ ...formMedico, departamento: e.target.value })}
                    required
                  >
                    <option value="">Seleccione Departamento Clínico (REPS)...</option>
                    {departamentosUnicos.map(dep => (
                      <option key={dep} value={dep}>{dep}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Sede Presencial Asignada *</label>
                  <select
                    className="form-select"
                    value={formMedico.sedeId}
                    onChange={e => setFormMedico({ ...formMedico, sedeId: e.target.value })}
                    required
                  >
                    <option value="">Seleccione Sede...</option>
                    {sedes.filter(s => s.activa).map(s => (
                      <option key={s.id} value={s.id}>{s.nombre} ({s.ciudad})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Hora Inicio de Jornada</label>
                  <select
                    className="form-select"
                    value={formMedico.horaInicio}
                    onChange={e => setFormMedico({ ...formMedico, horaInicio: e.target.value })}
                  >
                    <option value="07:00">07:00 AM</option>
                    <option value="07:30">07:30 AM</option>
                    <option value="08:00">08:00 AM</option>
                    <option value="08:30">08:30 AM</option>
                    <option value="09:00">09:00 AM</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Hora Fin de Jornada</label>
                  <select
                    className="form-select"
                    value={formMedico.horaFin}
                    onChange={e => setFormMedico({ ...formMedico, horaFin: e.target.value })}
                  >
                    <option value="15:00">03:00 PM</option>
                    <option value="16:00">04:00 PM</option>
                    <option value="16:30">04:30 PM</option>
                    <option value="17:00">05:00 PM</option>
                    <option value="18:00">06:00 PM</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1.8rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalMedicoAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent">
                  {medicoEnEdicion ? 'Actualizar Médico' : 'Guardar Médico'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREAR / EDITAR USUARIO (ADMINISTRADOR O AGENTE) */}
      {/* ======================================================== */}
      {modalUsuarioAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ background: formUsuario.rol === 'admin' ? '#EDE9FE' : '#E0F2FE', color: formUsuario.rol === 'admin' ? '#6D28D9' : '#028090', padding: '0.5rem', borderRadius: '10px' }}>
                  {formUsuario.rol === 'admin' ? <ShieldAlert size={22} /> : <UserCheck size={22} />}
                </div>
                <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0 }}>
                  {usuarioEnEdicion
                    ? `Configurar ${formUsuario.rol === 'admin' ? 'Administrador' : 'Agente'}: ${usuarioEnEdicion.nombre}`
                    : `Registrar Nuevo ${formUsuario.rol === 'admin' ? 'Administrador' : 'Agente'}`}
                </h3>
              </div>
              <button
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
                onClick={() => setModalUsuarioAbierto(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarAgente}>
              <div className="form-grid">
                {/* Selección de Rol (Exclusivo Super Admin) */}
                {isSuperAdmin && (
                  <div className="form-group full-width" style={{ background: '#F8FAFC', padding: '0.8rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    <label className="form-label" style={{ fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Crown size={15} color="#D97706" /> Rol del Usuario en IPS ARCAL *
                    </label>
                    <select
                      className="form-select"
                      value={formUsuario.rol}
                      onChange={e => {
                        const nuevoRol = e.target.value;
                        setFormUsuario(prev => ({
                          ...prev,
                          rol: nuevoRol,
                          cargo: nuevoRol === 'admin' ? 'Administrador de Sede / General' : 'Agente de Admisiones y Recepción'
                        }));
                      }}
                      required
                    >
                      <option value="admin">Administrador (Gestión de Sedes, Médicos y Agenda Info Salud)</option>
                      <option value="agente">Agente de Atención (Atención en Taquilla Presencial y Recepción)</option>
                    </select>
                    <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.3rem' }}>
                      {formUsuario.rol === 'admin'
                        ? 'Los administradores pueden gestionar sedes, médicos, especialidades y exportar la agenda de citas a Excel para Info Salud.'
                        : 'Los agentes operan en la ventanilla presencial de las sedes asignadas.'}
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Nombre Completo *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Lic. Carlos Andrés Restrepo"
                    value={formUsuario.nombre}
                    onChange={e => setFormUsuario({ ...formUsuario, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Usuario de Ingreso (Login) *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: carlos.restrepo"
                    value={formUsuario.username}
                    onChange={e => setFormUsuario({ ...formUsuario, username: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Correo Electrónico Corporativo</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="carlos.restrepo@ipsarcal.com"
                    value={formUsuario.email}
                    onChange={e => setFormUsuario({ ...formUsuario, email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Contraseña {usuarioEnEdicion ? '(Opcional / Dejar vacía para conservar)' : '*'}
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    value={formUsuario.password}
                    onChange={e => setFormUsuario({ ...formUsuario, password: e.target.value })}
                    placeholder={usuarioEnEdicion ? '••••••••' : 'Contraseña de acceso'}
                    required={!usuarioEnEdicion}
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Cargo Oficial</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Administrador Operativo de Sedes"
                    value={formUsuario.cargo}
                    onChange={e => setFormUsuario({ ...formUsuario, cargo: e.target.value })}
                  />
                </div>
              </div>

              {/* ASIGNACIÓN DE SEDES OPERATIVAS (Para Agentes o Administradores) */}
              <div style={{ marginTop: '1.2rem', background: '#F8FAFC', padding: '1.2rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                <label className="form-label" style={{ fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                  <Building2 size={16} color="#028090" />
                  Sedes Asignadas:
                </label>
                <p style={{ fontSize: '0.78rem', color: '#64748B', marginBottom: '0.8rem' }}>
                  {formUsuario.rol === 'admin'
                    ? 'Seleccione las sedes que coordinará este administrador (o marque todas para acceso maestro):'
                    : 'Seleccione las sedes en las que este agente tendrá autorización para gestionar la agenda presencial:'}
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.6rem' }}>
                  {sedes.map(sede => (
                    <label
                      key={sede.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                        padding: '0.6rem 0.8rem',
                        borderRadius: '8px',
                        background: '#FFFFFF',
                        border: `1.5px solid ${formUsuario.sedesAsignadas.includes(sede.id) ? '#028090' : '#CBD5E1'}`,
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formUsuario.sedesAsignadas.includes(sede.id)}
                        onChange={e => {
                          const checked = e.target.checked;
                          setFormUsuario(prev => ({
                            ...prev,
                            sedesAsignadas: checked
                              ? [...prev.sedesAsignadas, sede.id]
                              : prev.sedesAsignadas.filter(id => id !== sede.id)
                          }));
                        }}
                      />
                      <div style={{ fontSize: '0.82rem' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{sede.nombre}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{sede.ciudad}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* ESTADO HABILITADO / DESHABILITADO */}
              <div style={{ marginTop: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.6rem', background: '#F1F5F9', padding: '0.8rem 1rem', borderRadius: '10px' }}>
                <input
                  type="checkbox"
                  id="chk-agente-activo"
                  checked={formUsuario.activo}
                  onChange={e => setFormUsuario({ ...formUsuario, activo: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="chk-agente-activo" style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', cursor: 'pointer' }}>
                  Usuario Habilitado (Permitir acceso e inicio de sesión en el sistema)
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1.8rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalUsuarioAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent">
                  {usuarioEnEdicion ? 'Actualizar Usuario' : 'Guardar Nuevo Usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CONFIGURAR TIEMPOS DE CITA Y PAUSAS DEL MÉDICO (SUPER ADMIN) */}
      {/* ======================================================== */}
      {modalPausasAbierto && medicoParaPausas && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '680px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ background: '#FEF3C7', color: '#B45309', padding: '0.5rem', borderRadius: '10px' }}>
                  <Crown size={24} />
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#B45309', fontWeight: 800, textTransform: 'uppercase' }}>
                    Gestión Exclusiva de Super Administrador
                  </div>
                  <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0 }}>
                    Tiempos de Cita & Pausas: {medicoParaPausas.nombre}
                  </h3>
                </div>
              </div>
              <button
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
                onClick={() => setModalPausasAbierto(false)}
              >
                <X size={20} />
              </button>
            </div>

            {/* Banner Informativo del Especialista */}
            <div style={{ background: '#F8FAFC', padding: '0.8rem 1rem', borderRadius: '8px', border: '1px solid #E2E8F0', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>
                  {medicoParaPausas.departamento || medicoParaPausas.especialidadNombre} • {medicoParaPausas.consultorio}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                  Sede: {medicoParaPausas.sedeNombre} | Jornada: {medicoParaPausas.horaInicio} - {medicoParaPausas.horaFin}
                </div>
              </div>
              <span className="badge badge-web" style={{ fontWeight: 700 }}>
                {medicoParaPausas.registroMedico}
              </span>
            </div>

            <form onSubmit={guardarConfiguracionPausas}>
              {/* SECCIÓN 1: DURACIÓN DE CITA (NO PREDETERMINADA) */}
              <div style={{ background: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                  <Clock size={18} color="#028090" />
                  <h4 style={{ fontSize: '1rem', color: '#0F172A', margin: 0 }}>
                    1. Duración de Cita del Especialista
                  </h4>
                </div>
                <p style={{ fontSize: '0.78rem', color: '#64748B', marginBottom: '1rem', lineHeight: 1.5 }}>
                  El sistema asigna por defecto <b>30 minutos</b> por cita médica. Como Super Administrador, puede cambiar este tiempo para este profesional (ej: 15, 20, 30, 45 o 60 min). Los intervalos y la exportación de agenda a <b>Info Salud</b> se recalcularán automáticamente.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.6rem', marginBottom: '0.8rem' }}>
                  {[15, 20, 30, 40, 45, 60].map(mins => (
                    <label
                      key={mins}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.6rem 0.8rem',
                        borderRadius: '8px',
                        background: formPausas.duracionCitaMinutos === mins ? '#E0F2FE' : '#F8FAFC',
                        border: `1.5px solid ${formPausas.duracionCitaMinutos === mins ? '#028090' : '#E2E8F0'}`,
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="radio"
                        name="duracionCitaRadio"
                        value={mins}
                        checked={formPausas.duracionCitaMinutos === mins}
                        onChange={() => setFormPausas({ ...formPausas, duracionCitaMinutos: mins })}
                      />
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: formPausas.duracionCitaMinutos === mins ? '#0369A1' : '#334155' }}>
                        {mins} min {mins === 30 ? '(Predeterminado)' : ''}
                      </div>
                    </label>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <span style={{ fontSize: '0.78rem', color: '#475569' }}>O definir duración personalizada:</span>
                  <input
                    type="number"
                    min="10"
                    max="180"
                    step="5"
                    className="form-input"
                    style={{ width: '90px', padding: '0.3rem 0.5rem', fontSize: '0.82rem' }}
                    value={formPausas.duracionCitaMinutos}
                    onChange={e => setFormPausas({ ...formPausas, duracionCitaMinutos: parseInt(e.target.value, 10) || 30 })}
                  />
                  <span style={{ fontSize: '0.78rem', color: '#475569' }}>minutos por cita</span>
                </div>
              </div>

              {/* SECCIÓN 2: MOMENTOS DE PAUSA Y DESCANSO MÉDICO */}
              <div style={{ background: '#FFFFFF', border: '1.5px solid #E2E8F0', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                  <Coffee size={18} color="#D97706" />
                  <h4 style={{ fontSize: '1rem', color: '#0F172A', margin: 0 }}>
                    2. Momentos de Pausa / Descanso del Médico
                  </h4>
                </div>
                <p style={{ fontSize: '0.78rem', color: '#64748B', marginBottom: '1rem', lineHeight: 1.5 }}>
                  Configure franjas horarias de receso para este especialista (ejemplo: <b>descanso de 9:00 AM a 9:30 AM</b> o receso de almuerzo). Los espacios dentro de esta franja <b>quedarán completamente bloqueados</b> tanto en la web como en ventanilla presencial, y se reflejarán en la agenda interna para Info Salud.
                </p>

                {/* Formulario para agregar pausa */}
                <div style={{ background: '#FFFBEB', padding: '0.8rem 1rem', borderRadius: '8px', border: '1px solid #FDE68A', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#92400E', marginBottom: '0.5rem' }}>
                    + Programar Nuevo Momento de Descanso / Pausa:
                  </div>
                  <div className="pausa-form-grid">
                    <div>
                      <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#78350F', display: 'block', marginBottom: '0.2rem' }}>
                        Hora Inicio:
                      </label>
                      <input
                        type="time"
                        className="form-input"
                        style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem' }}
                        value={nuevaPausa.horaInicio}
                        onChange={e => setNuevaPausa({ ...nuevaPausa, horaInicio: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#78350F', display: 'block', marginBottom: '0.2rem' }}>
                        Hora Fin:
                      </label>
                      <input
                        type="time"
                        className="form-input"
                        style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem' }}
                        value={nuevaPausa.horaFin}
                        onChange={e => setNuevaPausa({ ...nuevaPausa, horaFin: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#78350F', display: 'block', marginBottom: '0.2rem' }}>
                        Motivo / Descripción:
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ej: Descanso de 9am a 9:30am / Pausa activa"
                        style={{ padding: '0.35rem 0.5rem', fontSize: '0.82rem' }}
                        value={nuevaPausa.motivo}
                        onChange={e => setNuevaPausa({ ...nuevaPausa, motivo: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '0.45rem 0.8rem', fontSize: '0.78rem', background: '#D97706', borderColor: '#D97706' }}
                      onClick={agregarPausaAlMedico}
                    >
                      <Plus size={14} /> Agregar
                    </button>
                  </div>
                </div>

                {/* Listado de pausas configuradas */}
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>
                  Pausas activas asignadas a este especialista ({formPausas.pausas.length}):
                </div>

                {formPausas.pausas.length === 0 ? (
                  <div style={{ padding: '1rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '8px', color: '#94A3B8', fontSize: '0.8rem', fontStyle: 'italic' }}>
                    Este profesional atiende de forma continua sin momentos de pausa programados.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {formPausas.pausas.map(p => (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.5rem 0.8rem',
                          background: '#FFFDF5',
                          border: '1px solid #FCD34D',
                          borderRadius: '8px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ fontWeight: 800, color: '#92400E', fontSize: '0.85rem' }}>
                            {p.horaInicio} - {p.horaFin}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: '#475569' }}>
                            — {p.motivo}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.72rem', color: '#DC2626', borderColor: '#FECACA' }}
                          onClick={() => eliminarPausaDelMedico(p.id)}
                          title="Eliminar este descanso"
                        >
                          <Trash2 size={12} /> Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalPausasAbierto(false)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-accent"
                  style={{ background: '#028090', fontWeight: 800, padding: '0.6rem 1.4rem' }}
                >
                  <Check size={16} /> Guardar Configuración de Tiempos & Pausas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREAR / EDITAR DATO CURIOSO (PORTAL WEB) */}
      {/* ======================================================== */}
      {modalCuriosoAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ background: '#F0F9E6', color: 'var(--brand-green-dark)', padding: '0.45rem', borderRadius: '8px' }}>
                  <BookOpen size={20} />
                </div>
                <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0 }}>
                  {curiosoEnEdicion ? 'Editar Dato Curioso' : 'Publicar Nuevo Dato Curioso'}
                </h3>
              </div>
              <button className="btn-close" onClick={() => setModalCuriosoAbierto(false)} type="button">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarCurioso}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Título del Dato Curioso *
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: ¿Por qué la dosimetría personal es vital en salud?"
                  value={formCurioso.titulo}
                  onChange={e => setFormCurioso({ ...formCurioso, titulo: e.target.value })}
                  required
                />
              </div>

              <div className="form-grid-2col">
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                    Categoría Temática *
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ej: Protección Radiológica / Cardiología"
                    value={formCurioso.categoria}
                    onChange={e => setFormCurioso({ ...formCurioso, categoria: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                    Tipo de Formato *
                  </label>
                  <select
                    className="form-input"
                    value={formCurioso.tipoMedia}
                    onChange={e => setFormCurioso({ ...formCurioso, tipoMedia: e.target.value })}
                  >
                    <option value="video">Video (YouTube / Shorts / Vimeo / MP4)</option>
                    <option value="imagen">Imagen / Infografía Médica</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  URL del Medio (Video o Imagen) *
                </label>
                <input
                  type="url"
                  className="form-input"
                  placeholder="https://www.youtube.com/watch?v=... o https://images.unsplash.com/..."
                  value={formCurioso.urlMedia}
                  onChange={e => setFormCurioso({ ...formCurioso, urlMedia: e.target.value })}
                  required
                />
                <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.2rem' }}>
                  Soporta enlaces de YouTube, YouTube Shorts, Vimeo, o enlaces directos de video/imagen web.
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Descripción / Contenido Explicativo *
                </label>
                <textarea
                  className="form-input"
                  rows={4}
                  placeholder="Explique el concepto médico o recomendación de salud con rigor y claridad..."
                  value={formCurioso.descripcion}
                  onChange={e => setFormCurioso({ ...formCurioso, descripcion: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Fuente de Información
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: Comité Científico IPS ARCAL / OMS"
                  value={formCurioso.fuente}
                  onChange={e => setFormCurioso({ ...formCurioso, fuente: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formCurioso.destacado}
                    onChange={e => setFormCurioso({ ...formCurioso, destacado: e.target.checked })}
                  />
                  <span>Destacar en portada</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formCurioso.activo}
                    onChange={e => setFormCurioso({ ...formCurioso, activo: e.target.checked })}
                  />
                  <span>Visible públicamente</span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalCuriosoAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent" style={{ background: 'var(--brand-green-dark)', color: 'white' }}>
                  <Check size={16} /> Guardar Dato Curioso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREAR / EDITAR ELEMENTO DE GALERÍA (PORTAL WEB) */}
      {/* ======================================================== */}
      {modalGaleriaAbierto && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ background: '#FDF2F7', color: '#EF5E95', padding: '0.45rem', borderRadius: '8px' }}>
                  <ImageIcon size={20} />
                </div>
                <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0 }}>
                  {galeriaEnEdicion ? 'Editar Elemento de Galería' : 'Agregar Elemento a Galería'}
                </h3>
              </div>
              <button className="btn-close" onClick={() => setModalGaleriaAbierto(false)} type="button">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarGaleria}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Título del Elemento *
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: Sala de Radiología Digital y Rayos X"
                  value={formGaleria.titulo}
                  onChange={e => setFormGaleria({ ...formGaleria, titulo: e.target.value })}
                  required
                />
              </div>

              <div className="form-grid-2col">
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                    Categoría *
                  </label>
                  <select
                    className="form-input"
                    value={formGaleria.categoria}
                    onChange={e => setFormGaleria({ ...formGaleria, categoria: e.target.value })}
                  >
                    <option value="Equipos de Alta Tecnología">Equipos de Alta Tecnología</option>
                    <option value="Instalaciones y Consultorios">Instalaciones y Consultorios</option>
                    <option value="Procedimientos Especializados">Procedimientos Especializados</option>
                    <option value="Videos Cortos">Videos Cortos</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                    Tipo de Formato *
                  </label>
                  <select
                    className="form-input"
                    value={formGaleria.tipoMedia}
                    onChange={e => setFormGaleria({ ...formGaleria, tipoMedia: e.target.value })}
                  >
                    <option value="imagen">Fotografía / Imagen</option>
                    <option value="video">Video Corto (30-60 seg)</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  URL de la Fotografía o Video Corto *
                </label>
                <input
                  type="url"
                  className="form-input"
                  placeholder="https://..."
                  value={formGaleria.urlMedia}
                  onChange={e => setFormGaleria({ ...formGaleria, urlMedia: e.target.value })}
                  required
                />
                {formGaleria.tipoMedia === 'video' && (
                  <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '0.2rem' }}>
                    Sugerencia: use cápsulas breves alojadas en YouTube/Vimeo/enlace directo para no sobrecargar el almacenamiento.
                  </div>
                )}
              </div>

              {formGaleria.tipoMedia === 'video' && (
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                    Duración Estimada (Ej: 0:45 min)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="0:45 min"
                    value={formGaleria.duracion}
                    onChange={e => setFormGaleria({ ...formGaleria, duracion: e.target.value })}
                  />
                </div>
              )}

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Descripción / Pie de Imagen
                </label>
                <textarea
                  className="form-input"
                  rows={3}
                  placeholder="Detalles sobre el equipo o el espacio físico mostrado..."
                  value={formGaleria.descripcion}
                  onChange={e => setFormGaleria({ ...formGaleria, descripcion: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalGaleriaAbierto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent" style={{ background: '#EF5E95', color: 'white' }}>
                  <Check size={16} /> Guardar en Galería
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: GESTIONAR Y RESPONDER PQRS */}
      {/* ======================================================== */}
      {modalResponderPqrsAbierto && pqrsEnGestion && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '680px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ background: '#FEF3C7', color: '#D97706', padding: '0.45rem', borderRadius: '8px' }}>
                  <FileText size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.25rem', color: '#0F172A', margin: 0 }}>
                    Gestión Oficial de PQRS
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#64748B' }}>
                    Radicado: <b>{pqrsEnGestion.radicado}</b> • Tipo: <b>{pqrsEnGestion.tipo}</b>
                  </div>
                </div>
              </div>
              <button className="btn-close" onClick={() => setModalResponderPqrsAbierto(false)} type="button">
                <X size={20} />
              </button>
            </div>

            {/* Resumen del Caso */}
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '1rem', marginBottom: '1.2rem', fontSize: '0.85rem' }}>
              <div className="form-grid-2col" style={{ gap: '0.5rem', marginBottom: '0.6rem' }}>
                <div><b>Solicitante:</b> {pqrsEnGestion.nombreCompleto}</div>
                <div><b>Documento:</b> {pqrsEnGestion.tipoDocumento} {pqrsEnGestion.numeroDocumento}</div>
                <div><b>Correo:</b> {pqrsEnGestion.email || 'No suministrado'}</div>
                <div><b>Teléfono:</b> {pqrsEnGestion.telefono || 'No suministrado'}</div>
              </div>
              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '0.5rem' }}>
                <b>Asunto:</b> {pqrsEnGestion.asunto}
              </div>
              <div style={{ marginTop: '0.3rem', color: '#475569' }}>
                <b>Descripción:</b> {pqrsEnGestion.descripcion}
              </div>

              {/* Documentos de prueba adjuntos */}
              {pqrsEnGestion.adjuntos && pqrsEnGestion.adjuntos.length > 0 && (
                <div style={{ marginTop: '0.7rem', borderTop: '1px solid #E2E8F0', paddingTop: '0.6rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    <Paperclip size={13} color="var(--brand-cyan-dark)" />
                    <span>Documentos de Prueba Adjuntos ({pqrsEnGestion.adjuntos.length}):</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {pqrsEnGestion.adjuntos.map((adj, i) => (
                      <a
                        key={adj.id || i}
                        href={adj.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          background: '#FFFFFF',
                          border: '1px solid #CBD5E1',
                          borderRadius: '6px',
                          padding: '0.3rem 0.6rem',
                          fontSize: '0.72rem',
                          color: '#0F172A',
                          textDecoration: 'none',
                          fontWeight: 600
                        }}
                      >
                        <FileText size={12} color="var(--brand-cyan-dark)" />
                        <span>{adj.nombreOriginal}</span>
                        {adj.tamanoBytes && <span style={{ color: '#94A3B8', fontSize: '0.66rem' }}>({formatearTamanoBytes(adj.tamanoBytes)})</span>}
                        <ExternalLink size={11} color="#64748B" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={guardarRespuestaPqrs}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Estado de la Solicitud *
                </label>
                <select
                  className="form-input"
                  value={formResponderPqrs.estado}
                  onChange={e => setFormResponderPqrs({ ...formResponderPqrs, estado: e.target.value })}
                  required
                >
                  <option value="Radicado">Radicado (Pendiente de inicio)</option>
                  <option value="En trámite">En trámite (En revisión asistencial / administrativa)</option>
                  <option value="Respondido">Respondido (Respuesta formal emitida al usuario)</option>
                  <option value="Cerrado">Cerrado (Caso concluido)</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Respuesta Oficial de IPS ARCAL *
                </label>
                <textarea
                  className="form-input"
                  rows={5}
                  placeholder="Redacte la respuesta clara y motivada para el paciente o solicitante..."
                  value={formResponderPqrs.respuestaOficial}
                  onChange={e => setFormResponderPqrs({ ...formResponderPqrs, respuestaOficial: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                  Funcionario / Área Responsable
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={formResponderPqrs.atendidoPor}
                  onChange={e => setFormResponderPqrs({ ...formResponderPqrs, atendidoPor: e.target.value })}
                  required
                />
              </div>

              {/* Casilla de Notificación por Correo Electrónico */}
              <div style={{ marginBottom: '1.2rem', background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: '8px', padding: '0.8rem' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', cursor: pqrsEnGestion.email ? 'pointer' : 'not-allowed', margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={formResponderPqrs.notificarEmail}
                    disabled={!pqrsEnGestion.email}
                    onChange={e => setFormResponderPqrs({ ...formResponderPqrs, notificarEmail: e.target.checked })}
                    style={{ marginTop: '0.15rem' }}
                  />
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#166534', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Mail size={14} />
                      <span>Enviar notificación formal por correo electrónico</span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#15803D', marginTop: '0.2rem', lineHeight: 1.45 }}>
                      {pqrsEnGestion.email ? (
                        <>Se enviará una notificación oficial a <b>{pqrsEnGestion.email}</b> informando que el caso <b>{pqrsEnGestion.radicado}</b> ha sido resuelto e indicando que puede consultar la resolución con su radicado en la página web oficial.</>
                      ) : (
                        <>El usuario no suministró correo electrónico al momento de radicar esta solicitud.</>
                      )}
                    </div>
                  </div>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalResponderPqrsAbierto(false)}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoRespuestaPqrs}
                  className="btn btn-accent"
                  style={{ background: '#D97706', color: 'white' }}
                >
                  <Send size={16} />
                  <span>{guardandoRespuestaPqrs ? 'Enviando y Guardando...' : 'Guardar Resolución Oficial'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
