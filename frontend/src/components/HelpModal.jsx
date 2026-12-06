import { useDialog } from '../hooks/useDialog'
import { useState } from 'react'

// ── Iconos ────────────────────────────────────────────────────────────────────
const IcoWelcome  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
const IcoBible    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
const IcoEditor   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
const IcoTools    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
const IcoSearch   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
const IcoSeries   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
const IcoCanvas   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
const IcoKeyboard = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg>
const IcoNote     = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
const IcoSlides   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/></svg>
const IcoMic      = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
const IcoPresent  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
const IcoConfession = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
const IcoX        = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>

// ── Ilustraciones ─────────────────────────────────────────────────────────────

const IlluOverview = () => (
  <svg viewBox="0 0 520 220" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    <rect x="0" y="0" width="110" height="220" fill="#111827" />
    <text x="55" y="18" textAnchor="middle" fill="#6b7280" fontSize="6" fontFamily="monospace">PÚLPITO DIGITAL</text>
    <text x="14" y="34" fill="#4b5563" fontSize="5" fontFamily="monospace">SERMONES</text>
    <rect x="8" y="38" width="94" height="13" rx="3" fill="#161e2b" />
    <text x="14" y="48" fill="#6b7280" fontSize="5.5" fontFamily="system-ui">📁 Mis sermones</text>
    <text x="14" y="62" fill="#4b5563" fontSize="5" fontFamily="monospace">LIBROS</text>
    {['Génesis','Éxodo','Levítico','Números','Mateo','Marcos','Juan','Romanos'].map((b,i) => (
      <g key={b}>
        <rect x="8" y={68+i*16} width="94" height="13" rx="3" fill={i===6 ? '#1e3a5f' : 'transparent'} />
        <text x="14" y={78+i*16} fill={i===6 ? '#93c5fd' : '#6b7280'} fontSize="6" fontFamily="system-ui">{b}</text>
      </g>
    ))}
    <rect x="110" y="0" width="145" height="220" fill="#111827" />
    <text x="118" y="18" fill="#6b7280" fontSize="5.5" fontFamily="monospace">NBLA NTV RV1960 NVI LBLA</text>
    <rect x="113" y="24" width="139" height="14" rx="3" fill="#161e2b" />
    <text x="183" y="34" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontFamily="system-ui" fontWeight="600">Juan 3</text>
    {[
      [1,'Había un hombre de los fariseos...'],
      [2,'Este vino a Jesús de noche...'],
      [3,'Respondió Jesús y le dijo...'],
      [16,'Porque de tal manera amó Dios...'],
      [17,'Porque no envió Dios a su Hijo...'],
      [18,'El que en él cree, no es condenado...'],
    ].map((v,i) => (
      <g key={i}>
        <rect x="113" y={44+i*18} width="139" height="16" rx="2" fill={i===3 ? '#1e3a5f' : 'transparent'} />
        <text x="118" y={55+i*18} fill={i===3 ? '#3b82f6' : '#4b5563'} fontSize="5.5" fontFamily="monospace">{v[0]}</text>
        <text x="130" y={55+i*18} fill={i===3 ? '#93c5fd' : '#6b7280'} fontSize="5.5" fontFamily="Georgia">{v[1]}</text>
      </g>
    ))}
    <rect x="255" y="0" width="265" height="220" fill="#0d1117" />
    <rect x="255" y="0" width="265" height="26" fill="#111827" />
    {['B','I','U','H1','H2'].map((t,i) => (
      <rect key={t} x={258+i*22} y="5" width="19" height="16" rx="3" fill="#161e2b" />
    ))}
    {['B','I','U','H1','H2'].map((t,i) => (
      <text key={t} x={267+i*22} y="16" textAnchor="middle" fill="#9ca3af" fontSize="7" fontFamily="monospace" fontWeight="700">{t}</text>
    ))}
    <rect x="370" y="5" width="70" height="16" rx="3" fill="#3b82f6" />
    <text x="405" y="16" textAnchor="middle" fill="#fff" fontSize="5.5" fontFamily="system-ui">Insertar Juan 3:16</text>
    <rect x="430" y="5" width="55" height="16" rx="3" fill="#161e2b" />
    <text x="457" y="16" textAnchor="middle" fill="#6b7280" fontSize="5.5" fontFamily="system-ui">Plantilla</text>
    <text x="268" y="50" fill="#e2e8f0" fontSize="10" fontFamily="Georgia" fontWeight="700">Título del Sermón</text>
    <line x1="263" y1="58" x2="510" y2="58" stroke="#1f2937" strokeWidth="1"/>
    <text x="268" y="72" fill="#9ca3af" fontSize="7" fontFamily="Georgia">Texto base: Juan 3:16</text>
    <text x="268" y="90" fill="#e2e8f0" fontSize="8" fontFamily="Georgia" fontWeight="600">1. Introducción</text>
    <rect x="261" y="100" width="200" height="24" rx="3" fill="#111827" />
    <line x1="263" y1="100" x2="263" y2="124" stroke="#3b82f6" strokeWidth="2"/>
    <text x="269" y="113" fill="#9ca3af" fontSize="5.5" fontFamily="Georgia" fontStyle="italic">Porque de tal manera amó Dios al mundo...</text>
    <text x="268" y="142" fill="#e2e8f0" fontSize="8" fontFamily="Georgia" fontWeight="600">2. Punto Principal</text>
    <rect x="255" y="208" width="265" height="12" fill="#111827" />
    <text x="263" y="217" fill="#6b7280" fontSize="5.5" fontFamily="monospace">312 palabras · ~2 min · Guardado ✓</text>
  </svg>
)

const IlluBible = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#111827' }}>
    {['NBLA','NTV','RV1960','NVI','LBLA'].map((t,i) => (
      <g key={t}>
        <rect x={16+i*88} y="10" width="78" height="20" rx="4" fill={i===0 ? '#3b82f6' : '#161e2b'} stroke={i===0 ? '#3b82f6' : '#1f2937'} strokeWidth="1"/>
        <text x={55+i*88} y="24" textAnchor="middle" fill={i===0 ? '#fff' : '#6b7280'} fontSize="8" fontFamily="monospace" fontWeight="700">{t}</text>
      </g>
    ))}
    <rect x="16" y="40" width="448" height="22" rx="4" fill="#161e2b" />
    <text x="36" y="54" textAnchor="middle" fill="#9ca3af" fontSize="14">‹</text>
    <text x="240" y="55" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="system-ui" fontWeight="600">Juan 3</text>
    <text x="444" y="54" textAnchor="middle" fill="#9ca3af" fontSize="14">›</text>
    {[
      [1,'Había un hombre de los fariseos que se llamaba Nicodemo...'],
      [3,'Respondió Jesús: De cierto te digo que el que no naciere...'],
      [16,'Porque de tal manera amó Dios al mundo, que ha dado a su...'],
      [17,'Porque no envió Dios a su Hijo al mundo para condenar...'],
      [36,'El que cree en el Hijo tiene vida eterna; pero el que...'],
    ].map((v,i) => (
      <g key={i}>
        <rect x="16" y={72+i*22} width="448" height="19" rx="2" fill={i===2 ? '#1e3a5f' : 'transparent'} />
        <text x="24" y={85+i*22} fill={i===2 ? '#3b82f6' : '#4b5563'} fontSize="6" fontFamily="monospace" fontWeight="700">{v[0]}</text>
        <text x="40" y={85+i*22} fill={i===2 ? '#93c5fd' : '#6b7280'} fontSize="6.5" fontFamily="Georgia">{v[1]}</text>
      </g>
    ))}
    <rect x="16" y="186" width="260" height="10" rx="3" fill="#161e2b" />
    <text x="22" y="194" fill="#6b7280" fontSize="6" fontFamily="system-ui">Seleccioná varios versículos → Insertar / Exégesis</text>
  </svg>
)

const IlluConfessions = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#111827' }}>
    <rect x="16" y="10" width="448" height="20" rx="4" fill="#161e2b" />
    <text x="24" y="24" fill="#e2e8f0" fontSize="8" fontFamily="Georgia">Romanos 8:28</text>
    <rect x="380" y="12" width="76" height="16" rx="8" fill="#1e3a5f" />
    <text x="418" y="23" textAnchor="middle" fill="#93c5fd" fontSize="7" fontFamily="system-ui" fontWeight="700">📜 Confesiones</text>

    <rect x="16" y="38" width="448" height="150" rx="6" fill="#161e2b" stroke="#1f2937" strokeWidth="1" />
    <text x="30" y="56" fill="#6b7280" fontSize="7" fontFamily="system-ui" fontWeight="700" letterSpacing="0.5">CATECISMO DE HEIDELBERG — P. 1</text>
    <text x="30" y="72" fill="#e2e8f0" fontSize="7.5" fontFamily="system-ui" fontWeight="600">¿Cuál es tu único consuelo en la vida y en la muerte?</text>
    <text x="30" y="86" fill="#9ca3af" fontSize="7" fontFamily="system-ui">Que no me pertenezco a mí mismo, sino que...</text>
    <rect x="30" y="96" width="128" height="14" rx="4" fill="none" stroke="#374151" strokeWidth="1" />
    <text x="94" y="105.5" textAnchor="middle" fill="#3b82f6" fontSize="6.5" fontFamily="system-ui" fontWeight="700">🌐 Traducir al español</text>

    <line x1="30" y1="122" x2="450" y2="122" stroke="#1f2937" strokeWidth="1" strokeDasharray="3,2" />
    <text x="30" y="136" fill="#6b7280" fontSize="6" fontFamily="system-ui" fontStyle="italic">📜 Documentos históricos — subordinados a la</text>
    <text x="30" y="146" fill="#6b7280" fontSize="6" fontFamily="system-ui" fontStyle="italic">Escritura, no tienen su autoridad.</text>

    <rect x="30" y="156" width="130" height="18" rx="9" fill="#1e3a5f" />
    <text x="95" y="167.5" textAnchor="middle" fill="#93c5fd" fontSize="6.5" fontFamily="system-ui" fontWeight="700">Justificación</text>
    <rect x="168" y="156" width="90" height="18" rx="9" fill="#1f2937" />
    <text x="213" y="167.5" textAnchor="middle" fill="#9ca3af" fontSize="6.5" fontFamily="system-ui">Elección</text>
    <rect x="266" y="156" width="90" height="18" rx="9" fill="#1f2937" />
    <text x="311" y="167.5" textAnchor="middle" fill="#9ca3af" fontSize="6.5" fontFamily="system-ui">Pacto</text>
  </svg>
)

const IlluSearch = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    <rect x="16" y="10" width="448" height="22" rx="6" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="36" y="25" fill="#4b5563" fontSize="8" fontFamily="system-ui">🔍  amor incondicional de Dios</text>
    <rect x="400" y="13" width="56" height="16" rx="4" fill="#3b82f6" />
    <text x="428" y="24" textAnchor="middle" fill="#fff" fontSize="7" fontFamily="system-ui">Buscar</text>
    <rect x="16" y="40" width="130" height="18" rx="4" fill="#3b82f6" />
    <text x="81" y="52" textAnchor="middle" fill="#fff" fontSize="7" fontFamily="system-ui" fontWeight="600">🧠 Por tema (IA)</text>
    <rect x="154" y="40" width="130" height="18" rx="4" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="219" y="52" textAnchor="middle" fill="#6b7280" fontSize="7" fontFamily="system-ui">🔤 Palabra exacta</text>
    <text x="16" y="74" fill="#4b5563" fontSize="6.5" fontFamily="monospace">12 resultados — ordenados por relevancia</text>
    {[
      ['Juan 3:16','NBLA','Porque de tal manera amó Dios al mundo, que dio a su Hijo...'],
      ['Rom 8:38-39','RV1960','Por lo cual estoy seguro de que ni la muerte, ni la vida...'],
      ['1 Juan 4:8','LBLA','El que no ama no conoce a Dios, porque Dios es amor...'],
    ].map((r,i) => (
      <g key={i}>
        <rect x="16" y={82+i*36} width="448" height="32" rx="5" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
        <text x="24" y={97+i*36} fill="#3b82f6" fontSize="7" fontFamily="monospace" fontWeight="700">{r[0]}</text>
        <rect x="390" y={85+i*36} width="30" height="12" rx="3" fill="#161e2b" />
        <text x="405" y={94+i*36} textAnchor="middle" fill="#4b5563" fontSize="6" fontFamily="monospace">{r[1]}</text>
        <text x="24" y={108+i*36} fill="#6b7280" fontSize="6" fontFamily="Georgia">{r[2]}</text>
      </g>
    ))}
    <rect x="16" y="190" width="80" height="8" rx="3" fill="#161e2b" />
    <text x="22" y="196" fill="#4b5563" fontSize="5.5" fontFamily="system-ui">📖 Insertar en sermón</text>
  </svg>
)

const IlluSeries = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    <rect x="16" y="10" width="200" height="18" rx="4" fill="#3b82f6" opacity="0.15" stroke="#3b82f6" strokeWidth="1"/>
    <circle cx="28" cy="19" r="5" fill="#3b82f6"/>
    <text x="40" y="23" fill="#93c5fd" fontSize="8" fontFamily="system-ui" fontWeight="700">Serie Romanos 2024</text>
    <text x="380" y="23" fill="#4b5563" fontSize="6.5" fontFamily="system-ui">3 sermones</text>
    {['Romanos 1: El evangelio de Dios','Romanos 5: Justificados por fe','Romanos 8: Nada nos separa'].map((s,i) => (
      <g key={i}>
        <rect x="32" y={36+i*20} width="400" height="16" rx="3" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
        <circle cx="42" cy={44+i*20} r="3" fill="#3b82f6" opacity="0.6"/>
        <text x="52" y={48+i*20} fill="#9ca3af" fontSize="6.5" fontFamily="system-ui">{s}</text>
      </g>
    ))}
    <rect x="16" y="100" width="200" height="18" rx="4" fill="#8b5cf6" opacity="0.15" stroke="#8b5cf6" strokeWidth="1"/>
    <circle cx="28" cy="109" r="5" fill="#8b5cf6"/>
    <text x="40" y="113" fill="#c4b5fd" fontSize="8" fontFamily="system-ui" fontWeight="700">Adviento 2024</text>
    <text x="380" y="113" fill="#4b5563" fontSize="6.5" fontFamily="system-ui">4 sermones</text>
    {['La promesa del Mesías','El testimonio de Juan','Dios con nosotros','La luz del mundo'].map((s,i) => (
      <g key={i}>
        <rect x="32" y={126+i*16} width="400" height="13" rx="3" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
        <circle cx="42" cy={132+i*16} r="3" fill="#8b5cf6" opacity="0.6"/>
        <text x="52" y={136+i*16} fill="#9ca3af" fontSize="6" fontFamily="system-ui">{s}</text>
      </g>
    ))}
    <text x="16" y="196" fill="#4b5563" fontSize="6" fontFamily="system-ui">Arrastrá sermones entre series · Un sermón puede pertenecer a varias series</text>
  </svg>
)

const IlluTools = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    <rect x="16" y="10" width="200" height="180" rx="8" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
    <text x="26" y="28" fill="#4b5563" fontSize="6" fontFamily="monospace" fontWeight="700" letterSpacing="1">ANÁLISIS</text>
    <rect x="22" y="33" width="188" height="18" rx="4" fill="#3b82f6"/>
    <text x="116" y="45" textAnchor="middle" fill="#fff" fontSize="7" fontFamily="system-ui">🔍 Exégesis del versículo</text>
    <rect x="22" y="55" width="188" height="18" rx="4" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="116" y="67" textAnchor="middle" fill="#6b7280" fontSize="7" fontFamily="system-ui">🖼 Lienzo exegético</text>
    <text x="26" y="86" fill="#4b5563" fontSize="6" fontFamily="monospace" fontWeight="700" letterSpacing="1">EXPORTAR</text>
    <rect x="22" y="91" width="188" height="18" rx="4" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="116" y="103" textAnchor="middle" fill="#6b7280" fontSize="7" fontFamily="system-ui">📄 Exportar Word</text>
    <rect x="22" y="113" width="188" height="18" rx="4" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="116" y="125" textAnchor="middle" fill="#6b7280" fontSize="7" fontFamily="system-ui">📑 Exportar PDF</text>
    <text x="26" y="144" fill="#4b5563" fontSize="6" fontFamily="monospace" fontWeight="700" letterSpacing="1">BÚSQUEDA BÍBLICA</text>
    <rect x="22" y="149" width="188" height="18" rx="4" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="116" y="161" textAnchor="middle" fill="#6b7280" fontSize="7" fontFamily="system-ui">📖 Buscar en la Biblia</text>
    <rect x="236" y="10" width="228" height="90" rx="6" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
    <text x="246" y="26" fill="#4ade80" fontSize="7" fontFamily="monospace" fontWeight="700">Exégesis — Juan 3:16 (NBLA)</text>
    <line x1="236" y1="30" x2="464" y2="30" stroke="#1f2937" strokeWidth="1"/>
    {['1. CONTEXTO HISTÓRICO','   Diálogo nocturno con Nicodemo...','2. TEOLOGÍA BÍBLICA','   El amor de Dios como motor...','3. DOCTRINA REFORMADA','   La elección incondicional...'].map((l,i) => (
      <text key={i} x="246" y={42+i*12} fill={i%2===0 ? '#6b7280' : '#4b5563'} fontSize="5.5" fontFamily="monospace">{l}</text>
    ))}
    <rect x="236" y="110" width="228" height="80" rx="6" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
    <text x="246" y="126" fill="#6b7280" fontSize="6.5" fontFamily="monospace">🖼 Lienzo exegético</text>
    <text x="246" y="142" fill="#4b5563" fontSize="6" fontFamily="Georgia">Creá composiciones visuales con</text>
    <text x="246" y="154" fill="#4b5563" fontSize="6" fontFamily="Georgia">los versículos para redes sociales</text>
    <text x="246" y="166" fill="#4b5563" fontSize="6" fontFamily="Georgia">o presentaciones.</text>
    <rect x="246" y="172" width="80" height="12" rx="3" fill="#3b82f6"/>
    <text x="286" y="181" textAnchor="middle" fill="#fff" fontSize="6" fontFamily="system-ui">Insertar en sermón</text>
  </svg>
)

const IlluCanvas = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    <rect x="16" y="10" width="448" height="28" rx="5" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
    <rect x="24" y="17" width="60" height="14" rx="3" fill="#161e2b"/>
    <text x="54" y="27" textAnchor="middle" fill="#6b7280" fontSize="6.5">🎨 Fondo</text>
    <rect x="94" y="17" width="100" height="14" rx="3" fill="#3b82f6"/>
    <text x="144" y="27" textAnchor="middle" fill="#fff" fontSize="6.5">Insertar en sermón</text>
    <rect x="204" y="17" width="80" height="14" rx="3" fill="#161e2b"/>
    <text x="244" y="27" textAnchor="middle" fill="#6b7280" fontSize="6.5">Guardar imagen</text>
    <rect x="294" y="17" width="40" height="14" rx="3" fill="#161e2b"/>
    <text x="314" y="27" textAnchor="middle" fill="#6b7280" fontSize="6.5">Cerrar</text>
    <rect x="16" y="46" width="448" height="148" rx="5" fill="#1a1a2e" stroke="#1f2937" strokeWidth="1"/>
    {[
      { x: 60,  y: 90,  w: 65,  text: 'Porque',   color: '#93c5fd', size: 14 },
      { x: 135, y: 80,  w: 40,  text: 'de',        color: '#c4b5fd', size: 12 },
      { x: 180, y: 95,  w: 40,  text: 'tal',       color: '#6ee7b7', size: 13 },
      { x: 225, y: 75,  w: 80,  text: 'manera',    color: '#fcd34d', size: 16 },
      { x: 315, y: 92,  w: 40,  text: 'amó',       color: '#f9a8d4', size: 14 },
      { x: 360, y: 82,  w: 42,  text: 'Dios',      color: '#93c5fd', size: 15 },
    ].map((w,i) => (
      <g key={i}>
        <rect x={w.x} y={w.y} width={w.w} height={w.size+8} rx="3" fill="rgba(255,255,255,0.05)"/>
        <text x={w.x+6} y={w.y+w.size} fill={w.color} fontSize={w.size} fontFamily="Georgia" fontWeight="700">{w.text}</text>
      </g>
    ))}
    <text x="240" y="170" textAnchor="middle" fill="#4b5563" fontSize="7" fontFamily="Georgia" fontStyle="italic">Juan 3:16 — NBLA</text>
  </svg>
)

const IlluKeyboard = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    {[
      { keys: ['Ctrl','B'], desc: 'Negrita' },
      { keys: ['Ctrl','I'], desc: 'Cursiva' },
      { keys: ['Ctrl','U'], desc: 'Subrayado' },
      { keys: ['Ctrl','Z'], desc: 'Deshacer' },
      { keys: ['Ctrl','Y'], desc: 'Rehacer' },
      { keys: ['Ctrl','S'], desc: 'Guardar (automático)' },
      { keys: ['Tab'],      desc: 'Sangría / siguiente campo' },
      { keys: ['Esc'],      desc: 'Cerrar modales' },
    ].map((row, i) => {
      const col = i < 4 ? 0 : 1
      const rowIdx = i < 4 ? i : i - 4
      const x = col === 0 ? 16 : 250
      const y = 16 + rowIdx * 44
      return (
        <g key={i}>
          <rect x={x} y={y} width="220" height="36" rx="6" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
          <g>
            {row.keys.map((k, ki) => (
              <g key={ki}>
                <rect x={x+10+ki*42} y={y+9} width={k.length > 2 ? 36 : 28} height="18" rx="4" fill="#161e2b" stroke="#374151" strokeWidth="1"/>
                <text x={x+10+ki*42+(k.length>2?18:14)} y={y+21} textAnchor="middle" fill="#e2e8f0" fontSize="7" fontFamily="monospace" fontWeight="700">{k}</text>
              </g>
            ))}
          </g>
          <text x={x+110} y={y+22} fill="#6b7280" fontSize="8" fontFamily="system-ui">{row.desc}</text>
        </g>
      )
    })}
  </svg>
)

const IlluNotes = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#111827' }}>
    {/* Encabezado panel */}
    <rect x="16" y="10" width="448" height="22" rx="4" fill="#161e2b" />
    <text x="240" y="24" textAnchor="middle" fill="#e2e8f0" fontSize="8" fontFamily="system-ui" fontWeight="600">Juan 1</text>
    {/* Botones A- A+ resaltador nota */}
    <rect x="16" y="38" width="36" height="16" rx="3" fill="#161e2b"/><text x="34" y="49" textAnchor="middle" fill="#6b7280" fontSize="7">A−</text>
    <rect x="56" y="38" width="28" height="16" rx="3" fill="#161e2b"/><text x="70" y="49" textAnchor="middle" fill="#6b7280" fontSize="7">15px</text>
    <rect x="88" y="38" width="36" height="16" rx="3" fill="#161e2b"/><text x="106" y="49" textAnchor="middle" fill="#6b7280" fontSize="7">A+</text>
    {/* Botón resaltador activo */}
    <rect x="128" y="38" width="28" height="16" rx="3" fill="rgb(234,179,8)"/>
    <text x="142" y="49" textAnchor="middle" fill="#000" fontSize="8">✏</text>
    {/* Botón nota */}
    <rect x="160" y="38" width="28" height="16" rx="3" fill="#161e2b" stroke="#374151" strokeWidth="1"/>
    <text x="174" y="49" textAnchor="middle" fill="#6b7280" fontSize="8">💬</text>
    {/* Versículos */}
    {[
      { v: 1, text: 'En el principio ya existía el Verbo...', hl: 3 },
      { v: 2, text: 'Él estaba con Dios en el principio.', hl: 0 },
      { v: 3, text: 'Por medio de él todas las cosas fueron creadas...', hl: 2 },
      { v: 4, text: 'En él estaba la vida, y la vida era la luz...', hl: 0, note: true },
      { v: 5, text: 'Esta luz resplandece en las tinieblas...', hl: 1 },
    ].map((row, i) => (
      <g key={i}>
        <rect x="16" y={62+i*22} width="448" height="19" rx="2"
          fill={row.hl === 3 ? 'rgba(234,179,8,0.72)' : row.hl === 2 ? 'rgba(234,179,8,0.42)' : row.hl === 1 ? 'rgba(234,179,8,0.18)' : 'transparent'} />
        {row.note && (
          <g>
            <circle cx="26" cy="71.5+22*4" r="5" fill="#3b82f6" opacity="0.9"/>
            <text x="26" y={73+i*22} textAnchor="middle" fill="#fff" fontSize="7">💬</text>
          </g>
        )}
        <text x="34" y={75+i*22} fill={row.hl > 0 ? '#1a1a1a' : '#4b5563'} fontSize="6" fontFamily="monospace" fontWeight="700">{row.v}</text>
        <text x="48" y={75+i*22} fill={row.hl > 0 ? '#1a1a1a' : '#6b7280'} fontSize="6.5" fontFamily="Georgia">{row.text}</text>
      </g>
    ))}
    {/* Modal de nota */}
    <rect x="270" y="130" width="190" height="64" rx="6" fill="#111827" stroke="#3b82f6" strokeWidth="1.5"/>
    <text x="280" y="145" fill="#3b82f6" fontSize="7" fontFamily="monospace" fontWeight="700">Juan 1:4</text>
    <text x="280" y="159" fill="#9ca3af" fontSize="6" fontFamily="Georgia" fontStyle="italic">Referencia al λόγος joánico.</text>
    <text x="280" y="171" fill="#9ca3af" fontSize="6" fontFamily="Georgia" fontStyle="italic">Ver prólogo del Evangelio.</text>
    <rect x="280" y="181" width="50" height="8" rx="2" fill="#3b82f6"/>
    <text x="305" y="188" textAnchor="middle" fill="#fff" fontSize="5.5">Guardar</text>
    <text x="16" y="196" fill="#4b5563" fontSize="6" fontFamily="system-ui">3 niveles de resaltado · notas por versículo o rango · sincronizado en la nube</text>
  </svg>
)

const IlluSlides = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    {/* Panel herramientas con sección diapositivas */}
    <rect x="16" y="10" width="180" height="180" rx="6" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
    <text x="26" y="28" fill="#4b5563" fontSize="6" fontFamily="monospace" fontWeight="700" letterSpacing="1">DIAPOSITIVAS</text>
    <rect x="22" y="33" width="168" height="16" rx="4" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="106" y="44" textAnchor="middle" fill="#6b7280" fontSize="6.5">📊 Cerrar diapositivas</text>
    <text x="26" y="60" fill="#4b5563" fontSize="6" fontFamily="monospace">COLOR DE FONDO</text>
    {['#ffffff','#1e3a5f','#111827','#f5f0e8','#1a2e1a','#3b0000'].map((c,i) => (
      <rect key={i} x={26+i*24} y="64" width="18" height="18" rx="3" fill={c} stroke={i===1 ? '#3b82f6' : '#374151'} strokeWidth={i===1 ? 2 : 1}/>
    ))}
    <text x="26" y="97" fill="#4b5563" fontSize="6" fontFamily="monospace">3 DIAPOSITIVAS</text>
    <rect x="130" y="90" width="54" height="12" rx="3" fill="#161e2b" stroke="#1f2937" strokeWidth="1"/>
    <text x="157" y="99" textAnchor="middle" fill="#3b82f6" fontSize="6">+ Agregar slide</text>
    {['Introducción','La promesa','Aplicación'].map((s,i) => (
      <g key={i}>
        <rect x="22" y={104+i*24} width="168" height="20" rx="4" fill={i===0 ? '#1e3a5f' : '#161e2b'} stroke={i===0 ? '#3b82f6' : '#1f2937'} strokeWidth="1"/>
        <text x="36" y={117+i*24} fill={i===0 ? '#93c5fd' : '#6b7280'} fontSize="6.5" fontFamily="system-ui" fontWeight={i===0 ? 700 : 400}>{i+1}. {s}</text>
      </g>
    ))}
    <rect x="22" y="176" width="168" height="10" rx="3" fill="#3b82f6"/>
    <text x="106" y="184" textAnchor="middle" fill="#fff" fontSize="6.5">🖥 Presentar en pantalla / TV</text>
    {/* Preview diapositiva */}
    <rect x="214" y="10" width="250" height="180" rx="6" fill="#1e3a5f"/>
    <text x="339" y="60" textAnchor="middle" fill="#fff" fontSize="18" fontFamily="Georgia" fontWeight="700">Introducción</text>
    <text x="339" y="80" textAnchor="middle" fill="#93c5fd" fontSize="9" fontFamily="Georgia">Juan 1:1</text>
    <text x="230" y="106" fill="#93c5fd" fontSize="7" fontFamily="Georgia">• En el principio era el Verbo</text>
    <text x="230" y="120" fill="#93c5fd" fontSize="7" fontFamily="Georgia">• El Verbo era con Dios</text>
    <text x="230" y="134" fill="#93c5fd" fontSize="7" fontFamily="Georgia">• El Verbo era Dios</text>
    <text x="339" y="185" textAnchor="middle" fill="#4b5563" fontSize="5.5" fontFamily="monospace">Compartí pantalla o conectá a proyector / TV</text>
  </svg>
)

const IlluDictation = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0d1117' }}>
    {/* Editor con texto */}
    <rect x="16" y="10" width="448" height="26" rx="4" fill="#111827"/>
    {['B','I','U','H1','🎤'].map((t,i) => (
      <g key={t}>
        <rect x={20+i*28} y="15" width="24" height="16" rx="3" fill={i===4 ? 'rgba(239,68,68,0.2)' : '#161e2b'} stroke={i===4 ? '#ef4444' : '#374151'} strokeWidth="1"/>
        <text x={32+i*28} y="26" textAnchor="middle" fill={i===4 ? '#ef4444' : '#9ca3af'} fontSize="7" fontFamily="monospace">{t}</text>
      </g>
    ))}
    <rect x="16" y="44" width="448" height="150" rx="4" fill="#111827" stroke="#1f2937" strokeWidth="1"/>
    <text x="26" y="68" fill="#e2e8f0" fontSize="9" fontFamily="Georgia" fontWeight="700">La Gracia de Dios</text>
    <text x="26" y="86" fill="#9ca3af" fontSize="7.5" fontFamily="Georgia">La gracia divina no es simplemente el favor de Dios hacia</text>
    <text x="26" y="99" fill="#9ca3af" fontSize="7.5" fontFamily="Georgia">el hombre, sino su amor soberano e inmerecido...</text>
    {/* Indicador grabando */}
    <rect x="130" y="130" width="220" height="50" rx="8" fill="#161e2b" stroke="#ef4444" strokeWidth="1.5"/>
    <circle cx="160" cy="155" r="8" fill="rgba(239,68,68,0.2)" stroke="#ef4444" strokeWidth="1.5"/>
    <circle cx="160" cy="155" r="4" fill="#ef4444"/>
    <text x="178" y="150" fill="#e2e8f0" fontSize="7.5" fontFamily="system-ui" fontWeight="600">Grabando...</text>
    <text x="178" y="163" fill="#6b7280" fontSize="6.5" fontFamily="system-ui">El texto aparece en tiempo real</text>
    {[6,10,14,8,12,16,9,11].map((h,i) => (
      <rect key={i} x={308+i*8} y={160-h} width="5" height={h*2} rx="2" fill="#ef4444" opacity="0.6"/>
    ))}
    <text x="240" y="192" textAnchor="middle" fill="#4b5563" fontSize="6" fontFamily="system-ui">Hacé clic en 🎤 para iniciar · clic de nuevo para detener e insertar el texto</text>
  </svg>
)

const IlluPresentation = () => (
  <svg viewBox="0 0 480 200" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', borderRadius: 10, background: '#0a0a0a' }}>
    {/* Pantalla completa simulada */}
    <rect x="16" y="10" width="448" height="170" rx="6" fill="#0d1117" stroke="#1f2937" strokeWidth="1"/>
    {/* Barra superior controles */}
    <rect x="16" y="10" width="448" height="26" rx="6" fill="#111827"/>
    {['A−','18','A+','1×','1.5×','2×'].map((t,i) => (
      <g key={t}>
        <rect x={24+i*38} y="15" width="30" height="16" rx="3" fill={i===4 ? '#3b82f6' : '#161e2b'} stroke="#374151" strokeWidth="1"/>
        <text x={39+i*38} y="26" textAnchor="middle" fill={i===4 ? '#fff' : '#6b7280'} fontSize="6.5" fontFamily="monospace">{t}</text>
      </g>
    ))}
    <rect x="390" y="15" width="30" height="16" rx="3" fill="#161e2b" stroke="#374151" strokeWidth="1"/>
    <text x="405" y="26" textAnchor="middle" fill="#6b7280" fontSize="6.5">✕</text>
    {/* Contenido del sermón */}
    <text x="240" y="72" textAnchor="middle" fill="#f1f5f9" fontSize="16" fontFamily="Georgia" fontWeight="700">La Soberanía de Dios</text>
    <line x1="80" y1="82" x2="400" y2="82" stroke="#1f2937" strokeWidth="1"/>
    <text x="240" y="100" textAnchor="middle" fill="#9ca3af" fontSize="8" fontFamily="Georgia">Texto base: Romanos 8:28</text>
    <text x="60" y="124" fill="#e2e8f0" fontSize="9" fontFamily="Georgia" fontWeight="600">1. La providencia divina</text>
    <text x="60" y="142" fill="#9ca3af" fontSize="7.5" fontFamily="Georgia">Todo lo que ocurre está bajo el control soberano</text>
    <text x="60" y="156" fill="#9ca3af" fontSize="7.5" fontFamily="Georgia">de Dios, incluyendo el sufrimiento de los creyentes.</text>
    {/* Bosquejo flotante */}
    <rect x="350" y="44" width="100" height="110" rx="5" fill="#111827" stroke="#374151" strokeWidth="1" opacity="0.95"/>
    <text x="400" y="58" textAnchor="middle" fill="#6b7280" fontSize="5.5" fontFamily="monospace">BOSQUEJO</text>
    {['1. La providencia','2. El propósito','3. La promesa'].map((h,i) => (
      <g key={i}>
        <text x="360" y={72+i*18} fill={i===0 ? '#3b82f6' : '#4b5563'} fontSize="6" fontFamily="system-ui">▸ {h}</text>
      </g>
    ))}
    <text x="240" y="192" textAnchor="middle" fill="#4b5563" fontSize="6" fontFamily="system-ui">Accedé desde el botón "Pantalla" en el editor · también desde "Presentar"</text>
  </svg>
)

// ── Secciones ─────────────────────────────────────────────────────────────────
const SECTIONS = [
  {
    id: 'welcome',
    label: 'Inicio',
    icon: IcoWelcome,
    title: 'Bienvenido a Púlpito Digital',
    subtitle: 'Tu espacio de preparación pastoral',
    illu: IlluOverview,
    body: 'Púlpito Digital es una herramienta diseñada para pastores y predicadores. Integrá lectura bíblica, escritura de sermones y análisis teológico en un solo lugar, con guardado automático en la nube y acceso desde cualquier dispositivo.',
    points: [
      'Sidebar izquierdo — seleccioná el libro bíblico y accedé a tus sermones guardados',
      'Panel central — leé la Biblia en 5 traducciones y seleccioná versículos',
      'Editor de sermones — escribí, formateá e insertá versículos con un clic',
      'Herramientas — exégesis con IA, búsqueda bíblica y exportación',
      'Todo se guarda automáticamente en la nube (indicador en la barra inferior)',
    ],
  },
  {
    id: 'bible',
    label: 'Biblia',
    icon: IcoBible,
    title: 'Panel bíblico',
    subtitle: 'Navegación, traducciones, resaltado y notas',
    illu: IlluBible,
    body: 'El panel bíblico te permite leer las Escrituras en cinco traducciones, navegar por capítulos y seleccionar versículos para insertar en tu sermón. Podés resaltar versículos, agregar notas personales y comparar traducciones.',
    points: [
      'Cinco traducciones disponibles: NBLA, NTV, RV1960, NVI y LBLA — todas almacenadas localmente para acceso offline',
      'Navegá capítulos con las flechas ‹ › o seleccioná el libro desde el sidebar',
      'Clic en un versículo para seleccionarlo — aparece resaltado en azul',
      'Selección múltiple — seguí haciendo clic en más versículos para seleccionarlos juntos',
      'Con versículos seleccionados aparece una barra inferior: "Insertar" los pone en el sermón, "Exégesis" los analiza con IA',
      'Botón resaltador (✏) — activalo y hacé clic en versículos para resaltarlos en amarillo con 3 niveles de intensidad; clic adicional elimina el resaltado',
      'Botón nota (💬) — con un versículo seleccionado, abrí el editor de notas; los versículos con nota muestran un ícono azul al inicio',
      'Comparar traducciones (⇄) — compará el versículo seleccionado en las 5 traducciones simultáneamente',
    ],
  },
  {
    id: 'notes',
    label: 'Notas',
    icon: IcoNote,
    title: 'Resaltado y notas de versículos',
    subtitle: 'Marcá y anotá versículos mientras estudiás',
    illu: IlluNotes,
    body: 'Podés resaltar versículos en amarillo con distintas intensidades y agregar notas personales a cualquier versículo o rango. Todo se guarda en la nube y está disponible desde cualquier dispositivo.',
    points: [
      'Resaltado — activá el botón ✏ en el panel bíblico y hacé clic en cualquier versículo para resaltarlo; cada clic adicional aumenta la intensidad (3 niveles); un cuarto clic elimina el resaltado',
      'El botón resaltador se pone amarillo mientras está activo para indicar el modo; hacé clic de nuevo para salir',
      'Notas — seleccioná un versículo o rango y presioná el botón 💬 para abrir el editor de notas; escribí tu reflexión y se guarda automáticamente',
      'Los versículos con nota muestran un pequeño ícono azul al inicio; hacé clic en él para leer o editar la nota',
      'Podés agregar notas a rangos de versículos — seleccioná varios antes de presionar 💬',
      'Botón "Ver todas las notas" (lista) — abre un panel con todas tus notas filtradas por fecha, A.T., N.T. o búsqueda por libro',
      'Desde el listado de notas podés exportarlas como documento Word, con o sin el texto de los versículos',
    ],
  },
  {
    id: 'search',
    label: 'Búsqueda',
    icon: IcoSearch,
    title: 'Búsqueda bíblica',
    subtitle: 'Búsqueda exacta, por tema con IA y búsquedas guardadas',
    illu: IlluSearch,
    body: 'El buscador bíblico tiene dos modos: búsqueda exacta de palabras o frases, y búsqueda semántica por tema usando inteligencia artificial. Los resultados se agrupan por subtema y se pueden guardar para consulta futura.',
    points: [
      'Modo "Palabra exacta" — buscá términos precisos en todas las traducciones que elijas',
      'Modo "Por tema (IA)" — describí un concepto teológico y la IA encuentra versículos relevantes agrupados por subtema (ej: "justificación forense", "atributo divino", "juicio escatológico")',
      'Botón "Contexto" en cada resultado — abre un panel flotante con el género literario, contexto inmediato, destinatarios y lugar en el libro del versículo, sin interpretación doctrinal',
      'El panel de contexto es movible y redimensionable; usá el botón "Insertar en el sermón" para incluirlo como cita',
      'Botón "Guardar esta búsqueda" (solo en modo IA) — guarda el tema, los versículos y sus contextos histórico-literarios en tu cuenta',
      'Sección "Búsquedas guardadas" en el panel de herramientas — accedé a búsquedas anteriores filtradas por tema, con tus propias notas editables',
      'Casillero "También buscar en confesiones/catecismos históricos" (modo IA) — suma resultados de la Confesión de Westminster, Belga, Cánones de Dort y Catecismo de Heidelberg al mismo buscador, ver sección "Confesiones"',
    ],
  },
  {
    id: 'confessions',
    label: 'Confesiones',
    icon: IcoConfession,
    title: 'Confesiones y catecismos históricos',
    subtitle: 'Westminster, Belga, Cánones de Dort y Heidelberg — con la cita bíblica que los respalda',
    illu: IlluConfessions,
    body: 'La app cruza automáticamente cada versículo con las confesiones y catecismos reformados que lo citan como prueba, y permite buscarlos por tema. Estos documentos son resúmenes históricos y humanos de doctrina, subordinados a la Escritura — nunca se presentan con su misma autoridad, y así lo indica la app en cada resultado.',
    points: [
      'Ícono 📜 junto a un versículo (panel bíblico) — aparece solo si ese versículo puntual está citado como prueba en alguno de los 4 documentos; tocalo para ver la cita completa',
      'Casillero "También buscar en confesiones/catecismos históricos" (buscador, modo "Por tema (IA)") — suma coincidencias de los 4 documentos a tu búsqueda por tema, en una sección aparte de los versículos',
      'Chips de temas frecuentes (justificación, elección, pacto, santificación, etc.) — un índice fijo de ~20 temas clásicos, no usa IA, funciona sin conexión',
      'Botón "🌐 Traducir al español" — el texto original está en inglés; la traducción se genera una vez y queda guardada para siempre, tanto para vos como para cualquier otro que la consulte después',
      'Los resultados de confesiones siempre aparecen separados visualmente de los versículos bíblicos, con la aclaración de que están subordinados a la Escritura',
    ],
  },
  {
    id: 'editor',
    label: 'Editor',
    icon: IcoEditor,
    title: 'Editor de sermones',
    subtitle: 'Escritura, formato, alineación e inserción de versículos',
    illu: IlluCanvas,
    body: 'El editor es un procesador de texto enriquecido pensado para la preparación de sermones. Soporta formato completo, alineación de texto, inserción de versículos bíblicos, plantillas y guardado automático en la nube.',
    points: [
      'Barra de herramientas con negrita, cursiva, subrayado, encabezados H1/H2 y listas ordenadas y no ordenadas',
      'Alineación de texto — dropdown junto a los botones de tamaño de fuente con cuatro opciones: izquierda, centrado, derecha y justificado; la alineación se conserva al exportar a Word y PDF',
      'Botón "Versículo" — inserta el versículo seleccionado en el panel bíblico como cita formateada',
      'Botón "Plantilla" — carga una estructura básica de sermón expositivo para empezar rápido',
      'Botón "Presentar" — modo lectura sin distracciones para predicar desde el dispositivo',
      'Botón "Bosquejo" — vista colapsada con solo los títulos del sermón, navegable con clic',
      'Guardado automático en la nube — el indicador en la barra inferior muestra el estado',
      'En celular — deslizá horizontalmente para pasar entre Libros, Biblia, Sermón y Herramientas',
    ],
  },
  {
    id: 'series',
    label: 'Series',
    icon: IcoSeries,
    title: 'Series de sermones',
    subtitle: 'Organizá tus sermones en colecciones temáticas',
    illu: IlluSeries,
    body: 'Las series te permiten agrupar sermones relacionados bajo un mismo título y color. Un sermón puede pertenecer a varias series al mismo tiempo. Accedé desde "Mis sermones" → pestaña "Series".',
    points: [
      'Creá series con nombre, descripción, color identificador y fechas opcionales de inicio y fin',
      'Asignás un sermón a una serie desde el botón "Serie" en la lista de sermones',
      'Drag & drop — arrastrá cualquier sermón directamente sobre una serie para asignarlo',
      'Un sermón puede pertenecer a múltiples series simultáneamente',
      'En la vista Series cada colección se expande para mostrar sus sermones; podés quitarlos con "Quitar"',
      'Los sermones sin serie aparecen en una sección separada "Sin serie" al pie de la lista',
      'Los badges de color en la lista de sermones indican a qué series pertenece cada uno',
      'Buscador (arriba de la lista) — filtra por título al instante; si escribís algo que no está en ningún título, además busca dentro del cuerpo de todos tus sermones ("¿ya prediqué sobre esto?") y muestra un recorte de contexto en una sección aparte',
    ],
  },
  {
    id: 'tools',
    label: 'Herramientas',
    icon: IcoTools,
    title: 'Panel de herramientas',
    subtitle: 'Exégesis, búsquedas guardadas y exportación',
    illu: IlluTools,
    body: 'El panel de herramientas concentra el análisis exegético con IA, las búsquedas bíblicas guardadas y las opciones de exportación del sermón.',
    points: [
      'Exégesis del versículo — analizá el versículo seleccionado con IA teológica reformada: contexto histórico, gramática, teología bíblica, doctrina y aplicación expositiva',
      'Lienzo exegético — creá composiciones visuales con las palabras del versículo para redes sociales o presentaciones',
      'Exportar Word — descargá el sermón como archivo .docx editable con alineación y formato preservados',
      'Exportar PDF — descargá el sermón como PDF listo para imprimir o compartir',
      'Búsqueda bíblica — buscá palabras exactas o temas en todas las traducciones locales',
      'Búsquedas guardadas — accedé a todas tus búsquedas por tema guardadas anteriormente, con sus versículos, contextos históricos y notas personales',
      'Confesiones y catecismos — cruce automático por versículo y búsqueda por tema en documentos reformados históricos, ver sección "Confesiones"',
    ],
  },
  {
    id: 'slides',
    label: 'Diapositivas',
    icon: IcoSlides,
    title: 'Diapositivas para proyector',
    subtitle: 'Creá y presentá slides desde la app',
    illu: IlluSlides,
    body: 'El módulo de diapositivas te permite crear presentaciones directamente desde el panel de herramientas y proyectarlas en una pantalla o TV durante el culto. Podés elegir el fondo, agregar título, subtítulo, versículo y puntos por slide.',
    points: [
      'Abrí el panel de diapositivas desde el botón "Diapositivas" en el panel de herramientas',
      'Elegí el color de fondo de toda la presentación — hay opciones predefinidas o podés poner un color personalizado',
      'Usá "Generar paleta con IA" para que la IA proponga combinaciones de colores según el tema del sermón',
      'Cada diapositiva tiene título, subtítulo, versículo y puntos — todos editables individualmente',
      'Reordenás los slides con las flechas ↑ ↓ y los eliminás con ✕',
      'El botón "Presentar en pantalla / TV" abre la presentación en pantalla completa — ideal para compartir pantalla en cultos híbridos o proyectar en un televisor',
      'La presentación avanza con las flechas del teclado o con clic',
    ],
  },
  {
    id: 'dictation',
    label: 'Micrófono',
    icon: IcoMic,
    title: 'Dictado por voz',
    subtitle: 'Dictá tu sermón con el micrófono',
    illu: IlluDictation,
    body: 'El editor incluye dictado por voz para que puedas escribir tu sermón hablando. Ideal para capturar ideas rápidamente o para ministros que prefieren dictar antes de escribir.',
    points: [
      'Hacé clic en el ícono 🎤 en la barra de herramientas del editor para iniciar la grabación',
      'El botón se pone rojo mientras está grabando — hablá con naturalidad y el texto aparece en tiempo real',
      'Hacé clic de nuevo en 🎤 para detener la grabación e insertar el texto dictado en el editor',
      'El dictado usa el reconocimiento de voz del navegador — funciona mejor en Chrome',
      'Podés dictar en español; el sistema reconoce términos bíblicos y teológicos comunes',
      'Después de dictar podés editar el texto normalmente con todas las herramientas de formato',
    ],
  },
  {
    id: 'presentation',
    label: 'Presentación',
    icon: IcoPresent,
    title: 'Modo pantalla completa',
    subtitle: 'Predicá desde la app sin distracciones',
    illu: IlluPresentation,
    body: 'El modo pantalla completa muestra el sermón en una vista limpia y cómoda para predicar desde el dispositivo. Podés ajustar la letra, el interlineado y navegar por el bosquejo flotante.',
    points: [
      'Accedé con el botón "Pantalla" en la barra del editor, o con "Presentar" en el menú superior',
      'Ajustá el tamaño de letra con A− y A+ para leer cómodamente desde el atril',
      'Cambiá el interlineado entre 1×, 1.5×, 2× y 2.5× según tu preferencia',
      'Activá el bosquejo flotante para ver todos los puntos del sermón — hacé clic en cualquier título para saltar directo a ese punto',
      'El fondo es negro por defecto para mayor contraste — podés cambiarlo a blanco si preferís',
      'Pinch-to-zoom disponible en tablet y celular para ajustar el tamaño sobre la marcha',
      'Tus preferencias de tamaño e interlineado se recuerdan para la próxima vez',
      'Cerrá el modo con la ✕ o presionando Escape',
    ],
  },
  {
    id: 'canvas',
    label: 'Lienzo',
    icon: IcoCanvas,
    title: 'Lienzo exegético',
    subtitle: 'Composiciones visuales con versículos',
    illu: IlluCanvas,
    body: 'El lienzo exegético te permite crear composiciones artísticas con las palabras de un versículo. Cada palabra es un elemento independiente que podés mover, redimensionar y estilizar libremente.',
    points: [
      'Se abre automáticamente con las palabras del versículo seleccionado distribuidas en el lienzo',
      'Usá la herramienta de selección (V) para mover, redimensionar y rotar cada palabra',
      'Cambiá el color de fondo con el selector: presets de blanco, crema, negro, azul noche, verde oliva y gris, o color personalizado',
      'Seleccioná elementos específicos antes de exportar para incluir solo lo que querés',
      '"Insertar en sermón" exporta el lienzo como imagen y la incrusta directamente en el editor',
      '"Guardar imagen" descarga el lienzo como archivo JPEG de alta calidad',
    ],
  },
  {
    id: 'keyboard',
    label: 'Atajos',
    icon: IcoKeyboard,
    title: 'Atajos de teclado',
    subtitle: 'Trabajá más rápido con el teclado',
    illu: IlluKeyboard,
    body: 'Púlpito Digital soporta los atajos estándar de edición de texto. Aprenderte los principales te va a ahorrar tiempo durante la preparación del sermón.',
    points: [
      'Ctrl+B / Cmd+B — Negrita',
      'Ctrl+I / Cmd+I — Cursiva',
      'Ctrl+U / Cmd+U — Subrayado',
      'Ctrl+Z / Cmd+Z — Deshacer · Ctrl+Y / Cmd+Y — Rehacer',
      'Ctrl+S / Cmd+S — El guardado es automático, pero podés usarlo para forzar guardado inmediato',
      'Esc — Cerrá modales y paneles abiertos',
    ],
  },
]

// ── Componente principal ──────────────────────────────────────────────────────
export default function HelpModal({ onClose, isMobile = false }) {
  const dialogRef = useDialog({ onClose, label: 'Ayuda' })
  const [active, setActive] = useState('welcome')
  const section = SECTIONS.find(s => s.id === active)
  const IllusComponent = section.illu

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: isMobile ? '0' : '20px',
      backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div ref={dialogRef} style={{
        background: 'var(--bg-panel)',
        border: '1px solid var(--border)',
        borderRadius: isMobile ? 0 : 14,
        width: '100%',
        maxWidth: isMobile ? '100%' : 860,
        height: isMobile ? '100%' : 'min(90vh, 640px)',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        overflow: 'hidden',
        boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
      }} onClick={e => e.stopPropagation()}>

        {/* Botón cerrar */}
        <button aria-label="Cerrar" onClick={onClose} style={{
          position: 'absolute',
          top: isMobile ? 12 : 16, right: isMobile ? 12 : 16,
          background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
          borderRadius: 8, padding: 6, cursor: 'pointer',
          color: 'var(--text-muted)', zIndex: 10,
          display: 'flex', alignItems: 'center',
        }}>
          <IcoX />
        </button>

        {/* ── Sidebar de secciones ── */}
        <div style={{
          flexShrink: 0,
          background: 'var(--bg-main)',
          borderRight: isMobile ? 'none' : '1px solid var(--border)',
          borderBottom: isMobile ? '1px solid var(--border)' : 'none',
          display: 'flex',
          flexDirection: isMobile ? 'row' : 'column',
          overflowX: isMobile ? 'auto' : 'visible',
          overflowY: isMobile ? 'hidden' : 'auto',
          padding: isMobile ? '8px 8px' : '16px 8px',
          gap: isMobile ? 4 : 2,
          width: isMobile ? '100%' : 140,
          scrollbarWidth: 'none',
        }}>
          {SECTIONS.map(s => {
            const Icon = s.icon
            const isActive = s.id === active
            return (
              <button key={s.id} onClick={() => setActive(s.id)} style={{
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
                alignItems: 'center',
                gap: isMobile ? 2 : 8,
                padding: isMobile ? '6px 10px' : '8px 10px',
                borderRadius: 8,
                border: 'none',
                background: isActive ? 'var(--verse-active-bg)' : 'transparent',
                color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: isMobile ? '0.6rem' : '0.78rem',
                fontWeight: isActive ? 600 : 400,
                textAlign: isMobile ? 'center' : 'left',
                transition: 'all 0.15s',
                flexShrink: 0,
                whiteSpace: isMobile ? 'nowrap' : 'normal',
                width: isMobile ? 'auto' : '100%',
              }}>
                <span style={{ opacity: isActive ? 1 : 0.6, flexShrink: 0 }}><Icon /></span>
                <span style={{ fontSize: isMobile ? '0.6rem' : '0.78rem', marginTop: isMobile ? 1 : 0 }}>{s.label}</span>
              </button>
            )
          })}
        </div>

        {/* ── Contenido ── */}
        <div style={{
          flex: 1, minWidth: 0, overflowY: 'auto',
          display: 'flex', flexDirection: 'column',
        }}>
          {/* Header */}
          <div style={{
            padding: isMobile ? '14px 16px 10px' : '20px 24px 14px',
            borderBottom: '1px solid var(--border)', flexShrink: 0,
          }}>
            <div style={{ fontSize: isMobile ? '1.1rem' : '1.3rem', fontWeight: 700, color: 'var(--text)', marginBottom: 3 }}>
              {section.title}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--accent)', fontWeight: 500 }}>
              {section.subtitle}
            </div>
          </div>

          {/* Cuerpo */}
          <div style={{ padding: isMobile ? '14px 16px' : '20px 24px', flex: 1 }}>
            <div style={{ marginBottom: 16 }}>
              <IllusComponent />
            </div>
            <p style={{
              fontSize: '0.85rem', lineHeight: 1.7,
              color: 'var(--text-muted)', margin: '0 0 14px',
              fontFamily: 'Georgia, serif',
            }}>
              {section.body}
            </p>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {section.points.map((point, i) => (
                <li key={i} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                  fontSize: '0.82rem', color: 'var(--text)', lineHeight: 1.5,
                }}>
                  <span style={{
                    flexShrink: 0, marginTop: 2,
                    width: 18, height: 18, borderRadius: 5,
                    background: 'var(--verse-active-bg)', color: 'var(--accent)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '0.65rem', fontWeight: 700, fontFamily: 'monospace',
                  }}>{i + 1}</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Navegación */}
          <div style={{
            padding: isMobile ? '10px 16px' : '12px 24px',
            borderTop: '1px solid var(--border)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexShrink: 0, background: 'var(--bg-main)',
          }}>
            {(() => {
              const idx = SECTIONS.findIndex(s => s.id === active)
              const prev = SECTIONS[idx - 1]
              const next = SECTIONS[idx + 1]
              return (
                <>
                  <button onClick={() => prev && setActive(prev.id)} disabled={!prev} style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '6px 12px',
                    background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                    borderRadius: 6, color: prev ? 'var(--text)' : 'var(--text-muted)',
                    cursor: prev ? 'pointer' : 'not-allowed',
                    fontSize: '0.78rem', opacity: prev ? 1 : 0.3, transition: 'all 0.15s',
                  }}>
                    ‹ {prev?.label || ''}
                  </button>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {SECTIONS.findIndex(s => s.id === active) + 1} / {SECTIONS.length}
                  </span>
                  <button onClick={() => next ? setActive(next.id) : onClose()} style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '6px 12px',
                    background: next ? 'var(--btn-bg)' : 'var(--accent)',
                    border: next ? '1px solid var(--btn-border)' : '1px solid var(--accent)',
                    borderRadius: 6, color: next ? 'var(--text)' : '#fff',
                    cursor: 'pointer', fontSize: '0.78rem', transition: 'all 0.15s',
                  }}>
                    {next ? `${next.label} ›` : 'Cerrar ✓'}
                  </button>
                </>
              )
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}
