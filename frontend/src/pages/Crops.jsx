import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Plus,
  Search,
  Filter,
  Sun,
  CloudRain,
  Droplets,
  Leaf,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  ChevronRight,
  RefreshCw,
  Download,
  BarChart2,
  RotateCcw,
  Loader,
  MapPin,
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { useFarmContext, useCropsData } from '../hooks/useApi'
import './Crops.css'

export default function Crops() {
  const { farms, selectedFarm, selectedFarmId, selectFarm, loading: farmsLoading, refetch: refetchFarms } = useFarmContext()
  const [activeTab, setActiveTab] = useState('compare')
  const [searchTerm, setSearchTerm] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedCropIds, setSelectedCropIds] = useState([])
  const [rotationYears, setRotationYears] = useState(5)
  const [showFarmSelector, setShowFarmSelector] = useState(false)

  const {
    catalog,
    comparison,
    rotationAnalysis,
    rotationSuggestions,
    loading,
    error,
    compareCrops,
    analyzeRotation,
    getRotationSuggestions,
  } = useCropsData(selectedFarmId)

  // Auto-select first farm if available
  useEffect(() => {
    if (!selectedFarmId && farms.length > 0) {
      selectFarm(farms[0].id)
    } else if (!selectedFarmId && farms.length === 0 && !farmsLoading) {
      setShowFarmSelector(true)
    }
  }, [farms, selectedFarmId, farmsLoading, selectFarm])

  // Load catalog on mount
  useEffect(() => {
    if (catalog.length === 0 && !loading) {
      // catalog is loaded automatically by the hook
    }
  }, [catalog.length, loading])

  // Auto-run comparison when farm and crops are selected
  useEffect(() => {
    if (selectedFarmId && selectedCropIds.length > 0) {
      compareCrops(selectedCropIds)
    }
  }, [selectedFarmId, selectedCropIds, compareCrops])

  // Auto-run rotation analysis
  useEffect(() => {
    if (selectedFarmId && activeTab === 'rotation') {
      analyzeRotation(rotationYears)
      getRotationSuggestions(rotationYears)
    }
  }, [selectedFarmId, activeTab, rotationYears, analyzeRotation, getRotationSuggestions])

  // If no farms exist, show empty state
  if (!farmsLoading && farms.length === 0 && !showFarmSelector) {
    return (
      <div className="crops">
        <div className="page-header">
          <div>
            <h1>Cultures et rotations</h1>
            <p className="page-subtitle">Comparez l'adéquation des cultures selon vos conditions pédoclimatiques</p>
          </div>
        </div>
        <div className="empty-state card">
          <div className="empty-state-icon">
            <MapPin size={48} />
          </div>
          <h2>Aucune exploitation enregistrée</h2>
          <p>Créez votre première exploitation pour accéder à l'analyse culturale</p>
          <button className="btn btn-primary" onClick={() => setShowFarmSelector(true)}>
            <MapPin size={18} /> Sélectionner une exploitation
          </button>
        </div>
      </div>
    )
  }

  // Farm selector modal
  if (showFarmSelector) {
    return (
      <div className="crops">
        <div className="farm-selector-modal card" role="dialog" aria-modal="true" aria-labelledby="farm-select-title">
          <header className="modal-header">
            <h2 id="farm-select-title">Sélectionner une exploitation</h2>
          </header>
          <div className="modal-body">
            {farmsLoading ? (
              <div className="loading-state"><Loader className="spin" /> Chargement...</div>
            ) : farms.length === 0 ? (
              <div className="empty-state">
                <p>Aucune exploitation trouvée</p>
              </div>
            ) : (
              <ul className="farm-selector-list">
                {farms.map(farm => (
                  <li key={farm.id}>
                    <button
                      className="farm-selector-item"
                      onClick={() => { selectFarm(farm.id); setShowFarmSelector(false); }}
                    >
                      <div className="farm-info">
                        <strong>{farm.name}</strong>
                        <span>{farm.region}, {farm.country} · {farm.area_hectares} ha</span>
                      </div>
                      <MapPin size={20} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    )
  }

  const filteredCrops = useMemo(() => {
    return catalog.filter(c =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
  }, [catalog, searchTerm])

  const getScoreColor = (score) => {
    if (score >= 85) return 'var(--color-primary)'
    if (score >= 70) return 'var(--color-warning)'
    return 'var(--color-danger)'
  }

  const getSuitabilityBadge = (suitability) => {
    if (!suitability) return 'badge-info'
    if (suitability.includes('Très') || suitability.includes('Excellent')) return 'badge-success'
    if (suitability.includes('Bien') || suitability.includes('Good')) return 'badge-info'
    if (suitability.includes('Adapté') || suitability.includes('Moderate')) return 'badge-warning'
    return 'badge-danger'
  }

  const getSuitabilityLabel = (score) => {
    if (score >= 85) return 'Très adapté'
    if (score >= 70) return 'Bien adapté'
    if (score >= 55) return 'Adapté'
    return 'Peu adapté'
  }

  // Transform comparison data for UI
  const comparisonRows = useMemo(() => {
    if (!comparison || !Array.isArray(comparison)) return []
    return comparison.map(item => {
      const crop = catalog.find(c => c.id === item.crop_id)
      return {
        crop_id: item.crop_id,
        crop_name: crop?.name || item.crop_id,
        crop_icon: crop?.icon || '🌱',
        score: item.suitability_score ?? 0,
        suitability: item.suitability_class || getSuitabilityLabel(item.suitability_score),
        details: {
          temp: item.temperature_score ?? 0,
          water: item.water_score ?? 0,
          soil: item.soil_score ?? 0,
          frost: item.frost_score ?? 0,
        },
        growth_days: crop?.growth_days || 0,
        water_need: crop?.water_need || 'Moyen',
        season: crop?.season || '—',
        temp_optimal: crop?.temperature_optimal || '—',
        frost_tolerance: crop?.frost_tolerance || '—',
      }
    })
  }, [comparison, catalog])

  const handleFarmChange = (farmId) => {
    selectFarm(farmId)
    setSelectedCropIds([])
    setShowFarmSelector(false)
  }

  const toggleCropSelection = (cropId) => {
    setSelectedCropIds(prev =>
      prev.includes(cropId)
        ? prev.filter(id => id !== cropId)
        : [...prev, cropId]
    )
  }

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  // Loading skeleton
  if (loading && (!catalog.length || !comparison)) {
    return (
      <div className="crops">
        <div className="page-header">
          <div>
            <h1>Cultures et rotations</h1>
            <p className="page-subtitle">{selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country}</p>
          </div>
        </div>
        <div className="skeleton-grid">
          <div className="context-skeleton card">
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-text"></div>
          </div>
          <div className="table-skeleton card" style={{ gridColumn: '1 / -1' }}>
            {[1,2,3,4,5].map(i => (
              <div key={i} className="skeleton skeleton-row"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const tabs = [
    { id: 'compare', label: 'Comparer cultures', icon: BarChart2 },
    { id: 'rotation', label: 'Rotations', icon: RotateCcw },
    { id: 'catalog', label: 'Catalogue', icon: Leaf },
  ]

  return (
    <div className="crops">
      <div className="page-header">
        <div>
          <h1>Cultures et rotations</h1>
          <p className="page-subtitle">
            {selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country}
            <button className="farm-switch-btn" onClick={() => setShowFarmSelector(true)}>
              <MapPin size={14} /> Changer
            </button>
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)} disabled={catalog.length === 0}>
          <Plus size={18} aria-hidden="true" />
          Ajouter culture
        </button>
      </div>

      {error && (
        <div className="alert alert-warning" role="alert">
          <AlertTriangle size={20} />
          <div>
            <strong>Erreur de chargement</strong>
            <p>{error}</p>
            <button className="btn btn-ghost btn-sm" onClick={() => window.location.reload()}>Réessayer</button>
          </div>
        </div>
      )}

      {!selectedFarmId ? (
        <div className="empty-state card">
          <div className="empty-state-icon"><MapPin size={48} /></div>
          <h2>Sélectionnez une exploitation</h2>
          <p>Choisissez une exploitation pour analyser l'adéquation des cultures</p>
          <button className="btn btn-primary" onClick={() => setShowFarmSelector(true)}>
            <MapPin size={18} /> Sélectionner
          </button>
        </div>
      ) : (
        <>
          <section className="farm-context card" aria-labelledby="farm-context-title">
            <header className="card-header">
              <h3 id="farm-context-title">Contexte de l'exploitation</h3>
            </header>
            <div className="card-body">
              {selectedFarm && (
                <div className="context-grid">
                  <div className="context-item">
                    <Sun size={16} aria-hidden="true" />
                    <div>
                      <span className="context-label">Température moyenne</span>
                      <span className="context-value">{selectedFarm.avg_temperature ? `${selectedFarm.avg_temperature}°C` : '—'}</span>
                    </div>
                  </div>
                  <div className="context-item">
                    <CloudRain size={16} aria-hidden="true" />
                    <div>
                      <span className="context-label">Précipitations annuelles</span>
                      <span className="context-value">{selectedFarm.total_precipitation ? `${selectedFarm.total_precipitation} mm` : '—'}</span>
                    </div>
                  </div>
                  <div className="context-item">
                    <Droplets size={16} aria-hidden="true" />
                    <div>
                      <span className="context-label">Capacité de rétention</span>
                      <span className="context-value">{selectedFarm.water_capacity || '—'}</span>
                    </div>
                  </div>
                  <div className="context-item">
                    <Leaf size={16} aria-hidden="true" />
                    <div>
                      <span className="context-label">Type de sol</span>
                      <span className="context-value">
                        {selectedFarm.soil_type || '—'} {selectedFarm.soil_ph ? `(pH ${selectedFarm.soil_ph})` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="context-item">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <div>
                      <span className="context-label">Jours de gel/an</span>
                      <span className="context-value">{selectedFarm.frost_days ?? '—'}</span>
                    </div>
                  </div>
                  <div className="context-item">
                    <RotateCcw size={16} aria-hidden="true" />
                    <div>
                      <span className="context-label">Saison de croissance</span>
                      <span className="context-value">
                        {selectedFarm.growing_season_start ? `Mois ${selectedFarm.growing_season_start}-${selectedFarm.growing_season_end}` : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <div className="crops-tabs" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`${tab.id}-panel`}
                className={`tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => { setActiveTab(tab.id); setSearchTerm(''); }}
              >
                <tab.icon size={16} aria-hidden="true" />
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'compare' && (
            <div id="compare-panel" role="tabpanel" className="compare-view">
              <div className="compare-toolbar">
                <div className="search-box">
                  <Search size={18} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Filtrer les cultures..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input"
                    style={{ width: 'auto', minWidth: '250px' }}
                  />
                </div>
                <div className="selected-crops">
                  <span className="selected-label">Sélectionnées:</span>
                  <div className="selected-chips">
                    {selectedCropIds.map((id) => {
                      const crop = catalog.find(c => c.id === id)
                      return crop && (
                        <span key={id} className="chip">
                          {crop.name}
                          <button className="chip-remove" onClick={() => toggleCropSelection(id)} aria-label={`Retirer ${crop.name}`}>
                            <XCircle size={12} />
                          </button>
                        </span>
                      )
                    })}
                    <button className="chip add-chip" onClick={() => setShowAddModal(true)} disabled={catalog.length === 0}>
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {comparisonRows.length === 0 && selectedCropIds.length === 0 ? (
                <div className="empty-state card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 'var(--spacing-xxl)' }}>
                  <div className="empty-state-icon"><BarChart2 size={48} /></div>
                  <h3>Aucune culture sélectionnée</h3>
                  <p>Cliquez sur "Ajouter culture" pour choisir les cultures à comparer</p>
                </div>
              ) : comparisonRows.length === 0 ? (
                <div className="empty-state card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 'var(--spacing-xxl)' }}>
                  <div className="empty-state-icon"><Loader className="spin" size={48} /></div>
                  <h3>Calcul en cours...</h3>
                  <p>L'analyse d'adéquation est en cours de traitement</p>
                </div>
              ) : (
                <>
                  <div className="comparison-table-container">
                    <table className="comparison-table">
                      <thead>
                        <tr>
                          <th>Culture</th>
                          <th>Score global</th>
                          <th>Adéquation</th>
                          <th>Température</th>
                          <th>Eau</th>
                          <th>Sol</th>
                          <th>Gel</th>
                          <th>Cycle</th>
                          <th>Besoins en eau</th>
                          <th>Saison</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonRows.map((item) => (
                          <tr key={item.crop_id} className={selectedCropIds.includes(item.crop_id) ? 'selected' : ''}>
                            <td>
                              <div className="crop-cell">
                                <span className="crop-icon">{item.crop_icon}</span>
                                <strong>{item.crop_name}</strong>
                              </div>
                            </td>
                            <td>
                              <div className="score-cell">
                                <div className="score-circle" style={{ '--score-color': getScoreColor(item.score) }}>
                                  {item.score}
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className={`badge ${getSuitabilityBadge(item.suitability)}`}>{item.suitability}</span>
                            </td>
                            <td>
                              <div className="mini-bar" style={{ '--fill': `${item.details.temp}%`, '--color': getScoreColor(item.details.temp) }}></div>
                              <span>{item.details.temp}%</span>
                            </td>
                            <td>
                              <div className="mini-bar" style={{ '--fill': `${item.details.water}%`, '--color': getScoreColor(item.details.water) }}></div>
                              <span>{item.details.water}%</span>
                            </td>
                            <td>
                              <div className="mini-bar" style={{ '--fill': `${item.details.soil}%`, '--color': getScoreColor(item.details.soil) }}></div>
                              <span>{item.details.soil}%</span>
                            </td>
                            <td>
                              <div className="mini-bar" style={{ '--fill': `${item.details.frost}%`, '--color': getScoreColor(item.details.frost) }}></div>
                              <span>{item.details.frost}%</span>
                            </td>
                            <td><span className="cycle-badge">{item.growth_days} j</span></td>
                            <td>{item.water_need}</td>
                            <td>{item.season}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="radar-chart-section card">
                    <header className="card-header">
                      <h2>Visualisation comparative (cultures sélectionnées)</h2>
                    </header>
                    <div className="card-body">
                      <div className="chart-container" style={{ height: 350 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={comparisonRows} layout="vertical" margin={{ top: 10, right: 30, left: 80, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" horizontal={false} />
                            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--color-text-muted)" }} axisLine={false} tickLine={false} />
                            <YAxis type="category" dataKey="crop_name" width={120} tick={{ fontSize: 11, fill: "var(--color-text-muted)" }} axisLine={false} tickLine={false} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "var(--color-bg-elevated)",
                                border: "1px solid var(--color-border-light)",
                                borderRadius: "10px",
                                boxShadow: "var(--shadow-md)"
                              }}
                              formatter={(value, name) => [value + '%', name]}
                            />
                            <Bar dataKey="details.temp" name="Température" fill="#F59E0B" radius={[0, 4, 4, 0]} />
                            <Bar dataKey="details.water" name="Eau" fill="#3B82F6" radius={[0, 4, 4, 0]} />
                            <Bar dataKey="details.soil" name="Sol" fill="#4CAF50" radius={[0, 4, 4, 0]} />
                            <Bar dataKey="details.frost" name="Gel" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <p className="chart-source">Scores sur 100 basés sur l'adéquation pédoclimatique locale. Source: FAO GAEZ, règles agronomiques, données climatiques NASA POWER.</p>
                    </div>
                  </div>

                  <div className="crop-details-grid">
                    {comparisonRows.map((item) => (
                      <article key={item.crop_id} className="crop-detail-card card">
                        <header className="card-header">
                          <div className="crop-detail-header">
                            <span className="crop-icon-large">{item.crop_icon}</span>
                            <div>
                              <h3>{item.crop_name}</h3>
                              <span className={`badge ${getSuitabilityBadge(item.suitability)}`}>{item.suitability} • Score: {item.score}/100</span>
                            </div>
                          </div>
                        </header>
                        <div className="card-body">
                          <div className="detail-grid">
                            <div className="detail-item">
                              <Sun size={16} aria-hidden="true" />
                              <div>
                                <span className="detail-label">Température optimale</span>
                                <span className="detail-value">{item.temp_optimal}</span>
                              </div>
                            </div>
                            <div className="detail-item">
                              <Droplets size={16} aria-hidden="true" />
                              <div>
                                <span className="detail-label">Besoins en eau</span>
                                <span className="detail-value">{item.water_need}</span>
                              </div>
                            </div>
                            <div className="detail-item">
                              <AlertTriangle size={16} aria-hidden="true" />
                              <div>
                                <span className="detail-label">Tolérance au gel</span>
                                <span className="detail-value">{item.frost_tolerance}</span>
                              </div>
                            </div>
                            <div className="detail-item">
                              <RotateCcw size={16} aria-hidden="true" />
                              <div>
                                <span className="detail-label">Durée du cycle</span>
                                <span className="detail-value">{item.growth_days} jours</span>
                              </div>
                            </div>
                            <div className="detail-item">
                              <Leaf size={16} aria-hidden="true" />
                              <div>
                                <span className="detail-label">Saison</span>
                                <span className="detail-value">{item.season}</span>
                              </div>
                            </div>
                          </div>
                          <div className="score-breakdown">
                            <h4>Détail des scores</h4>
                            <div className="score-bars">
                              {Object.entries(item.details).map(([key, value]) => (
                                <div key={key} className="score-bar-row">
                                  <span className="score-bar-label">{key === 'temp' ? 'Température' : key === 'water' ? 'Eau' : key === 'soil' ? 'Sol' : 'Gel'}</span>
                                  <div className="score-bar-track">
                                    <div className="score-bar-fill" style={{ width: `${value}%`, background: getScoreColor(value) }}></div>
                                  </div>
                                  <span className="score-bar-value">{value}%</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="crop-recommendations">
                            <h4>Recommandations</h4>
                            <ul>
                              {item.score >= 85 && <li><CheckCircle size={14} /> Culture très bien adaptée aux conditions locales</li>}
                              {item.details.water < 70 && <li><AlertTriangle size={14} /> Besoins en eau élevés - irrigation recommandée</li>}
                              {item.details.frost < 50 && <li><AlertTriangle size={14} /> Sensible au gel - attention aux semis précoces</li>}
                              {item.score < 70 && <li><Info size={14} /> Culture peu adaptée - envisager variétés tolérantes ou culture alternative</li>}
                            </ul>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'rotation' && (
            <div id="rotation-panel" role="tabpanel" className="rotation-view">
              <div className="rotation-header">
                <h2>Planification des rotations</h2>
                <p>Sélectionnez une séquence culturale sur 3-5 ans pour optimiser la fertilité et réduire les maladies</p>
                <div className="rotation-controls">
                  <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    Durée: <select className="input" value={rotationYears} onChange={(e) => setRotationYears(parseInt(e.target.value))} style={{ width: 'auto' }}>
                      <option value={3}>3 ans</option>
                      <option value={4}>4 ans</option>
                      <option value={5}>5 ans</option>
                    </select>
                  </label>
                  <button className="btn btn-secondary" onClick={() => { analyzeRotation(rotationYears); getRotationSuggestions(rotationYears); }} disabled={loading}>
                    <RefreshCw size={16} className={loading ? 'spinning' : ''} />
                    {loading ? 'Analyse...' : 'Lancer analyse'}
                  </button>
                </div>
              </div>

              <div className="rotation-builder card">
                <div className="card-body">
                  <div className="rotation-years">
                    {Array.from({ length: rotationYears }, (_, i) => (
                      <div key={i} className="rotation-year">
                        <label className="year-label">Année {i + 1}</label>
                        <select className="input rotation-select">
                          <option value="">— Choisir —</option>
                          {catalog.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                        <div className="year-indicators">
                          <span className="indicator" title="Azote"><Sun size={12} /> N</span>
                          <span className="indicator" title="Carbone"><Leaf size={12} /> C</span>
                          <span className="indicator" title="Eau"><Droplets size={12} /> -</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {rotationAnalysis && (
                    <div className="rotation-analysis">
                      <h3>Analyse de la rotation</h3>
                      <div className="analysis-grid">
                        {rotationAnalysis.items?.map((item, idx) => (
                          <div key={idx} className={`analysis-item ${item.status === 'good' ? 'good' : item.status === 'warning' ? 'warning' : 'info'}`}>
                            {item.status === 'good' && <CheckCircle size={20} />}
                            {item.status === 'warning' && <AlertTriangle size={20} />}
                            {item.status === 'info' && <Info size={20} />}
                            <div>
                              <strong>{item.title}</strong>
                              <p>{item.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {rotationSuggestions && rotationSuggestions.length > 0 && (
                    <div className="rotation-suggestions">
                      <h3>Rotations suggérées</h3>
                      <div className="suggestions-grid">
                        {rotationSuggestions.map((suggestion, idx) => (
                          <div key={idx} className="suggestion-card card">
                            <div className="card-body">
                              <h4>Rotation {idx + 1} (Score: {suggestion.score}/100)</h4>
                              <div className="suggestion-sequence">
                                {suggestion.years?.map((year, yIdx) => (
                                  <span key={yIdx} className="suggestion-year">{year.crop_name} <span className="suggestion-year-label">Y{yIdx + 1}</span></span>
                                ))}
                              </div>
                              <p className="suggestion-benefits">{suggestion.benefits}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'catalog' && (
            <div id="catalog-panel" role="tabpanel" className="catalog-view">
              <div className="catalog-toolbar">
                <div className="search-box">
                  <Search size={18} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Rechercher une culture..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input"
                    style={{ width: 'auto', minWidth: '300px' }}
                  />
                </div>
                <button className="btn btn-secondary" disabled>
                  <Filter size={18} aria-hidden="true" />
                  Filtres avancés
                </button>
              </div>

              {catalog.length === 0 ? (
                <div className="empty-state card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 'var(--spacing-xxl)' }}>
                  <div className="empty-state-icon"><Loader className="spin" size={48} /></div>
                  <h3>Chargement du catalogue...</h3>
                  <p>Récupération des cultures depuis l'API</p>
                </div>
              ) : (
                <div className="catalog-grid">
                  {filteredCrops.map((crop) => (
                    <article key={crop.id} className="catalog-card card">
                      <div className="catalog-card-header">
                        <span className="catalog-icon">{crop.icon || '🌱'}</span>
                        <div>
                          <h3>{crop.name}</h3>
                          <span className="catalog-season">{crop.season || '—'}</span>
                        </div>
                      </div>
                      <div className="catalog-card-body">
                        <div className="catalog-specs">
                          <div className="spec">
                            <Sun size={14} />
                            <span>{crop.temperature_optimal || '—'}</span>
                          </div>
                          <div className="spec">
                            <Droplets size={14} />
                            <span>{crop.water_need || '—'}</span>
                          </div>
                          <div className="spec">
                            <AlertTriangle size={14} />
                            <span>Gel: {crop.frost_tolerance || '—'}</span>
                          </div>
                          <div className="spec">
                            <RotateCcw size={14} />
                            <span>{crop.growth_days || '—'} j</span>
                          </div>
                        </div>
                        <div className="catalog-actions">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => toggleCropSelection(crop.id)}
                            disabled={selectedCropIds.includes(crop.id)}
                          >
                            <Plus size={14} />
                            {selectedCropIds.includes(crop.id) ? 'Ajoutée' : 'Comparer'}
                          </button>
                          <button className="btn btn-ghost btn-sm" disabled>
                            <Info size={14} />
                            Fiche complète
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="add-crop-title">
            <header className="modal-header">
              <h2 id="add-crop-title">Ajouter une culture à la comparaison</h2>
              <button className="icon-btn" onClick={() => setShowAddModal(false)} aria-label="Fermer">
                <XCircle size={20} />
              </button>
            </header>
            <div className="modal-body">
              <p>Sélectionnez une culture à ajouter à votre comparaison:</p>
              <div className="crop-selector-grid">
                {catalog.filter(c => !selectedCropIds.includes(c.id)).map((crop) => (
                  <button key={crop.id} className="crop-selector-card" onClick={() => { toggleCropSelection(crop.id); setShowAddModal(false); }}>
                    <span className="selector-icon">{crop.icon || '🌱'}</span>
                    <strong>{crop.name}</strong>
                    <span className="selector-meta">{crop.season || '—'} • {crop.water_need || '—'} • {crop.growth_days || '—'}j</span>
                  </button>
                ))}
                {catalog.filter(c => !selectedCropIds.includes(c.id)).length === 0 && (
                  <p className="empty-hint">Toutes les cultures sont déjà sélectionnées</p>
                )}
              </div>
            </div>
            <footer className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Annuler</button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}