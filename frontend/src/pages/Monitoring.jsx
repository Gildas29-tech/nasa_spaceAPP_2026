import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Eye,
  AlertTriangle,
  CheckCircle,
  MapPin,
  Layers,
  MoreVertical,
  Loader,
  ChevronDown,
} from 'lucide-react'
import { MapContainer, TileLayer, Polygon, useMap } from 'react-leaflet'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import 'leaflet/dist/leaflet.css'
import { useFarmContext, useMonitoringData, useAnalysisCollection } from '../hooks/useApi'
import './Monitoring.css'

export default function Monitoring() {
  const { farms, selectedFarm, selectedFarmId, selectFarm, loading: farmsLoading, refetch: refetchFarms } = useFarmContext()
  const [activeView, setActiveView] = useState('timeseries')
  const [selectedDate, setSelectedDate] = useState(null)
  const [compareDate, setCompareDate] = useState(null)
  const [showFarmSelector, setShowFarmSelector] = useState(false)
  const [cloudCoverMax, setCloudCoverMax] = useState(30)
  const [dateRange, setDateRange] = useState({ start: null, end: null })

  const {
    ndviTimeSeries,
    ndviStatistics,
    sentinelAcquisitions,
    landsatAcquisitions,
    availableDates,
    loading,
    error,
    refetch
  } = useMonitoringData(selectedFarmId, {
    startDate: dateRange.start,
    endDate: dateRange.end,
    cloudCoverMax,
  })

  const { collecting, collect } = useAnalysisCollection()

  // Auto-select first farm if available
  useEffect(() => {
    if (!selectedFarmId && farms.length > 0) {
      selectFarm(farms[0].id)
    } else if (!selectedFarmId && farms.length === 0 && !farmsLoading) {
      setShowFarmSelector(true)
    }
  }, [farms, selectedFarmId, farmsLoading, selectFarm])

  // Set default selected date to latest available
  useEffect(() => {
    if (availableDates.length > 0 && !selectedDate) {
      setSelectedDate(availableDates[0])
    }
  }, [availableDates, selectedDate])

  // If no farms exist, show empty state
  if (!farmsLoading && farms.length === 0 && !showFarmSelector) {
    return (
      <div className="monitoring">
        <div className="page-header">
          <div>
            <h1>Surveillance végétale</h1>
            <p className="page-subtitle">Suivez l'évolution de la végétation via les indices NDVI (Sentinel-2 / Landsat)</p>
          </div>
        </div>
        <div className="empty-state card">
          <div className="empty-state-icon">
            <MapPin size={48} />
          </div>
          <h2>Aucune exploitation enregistrée</h2>
          <p>Créez votre première exploitation pour accéder à la surveillance végétale</p>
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
      <div className="monitoring">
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

  // Get current NDVI for selected date
  const currentNDVI = useMemo(() => {
    if (!selectedDate || !ndviTimeSeries.length) return null
    const point = ndviTimeSeries.find(d => d.date === selectedDate)
    return point?.ndvi ?? null
  }, [selectedDate, ndviTimeSeries])

  const previousNDVI = useMemo(() => {
    if (!selectedDate || !ndviTimeSeries.length) return null
    const idx = ndviTimeSeries.findIndex(d => d.date === selectedDate)
    if (idx <= 0) return null
    return ndviTimeSeries[idx - 1]?.ndvi ?? null
  }, [selectedDate, ndviTimeSeries])

  const ndviChange = useMemo(() => {
    if (currentNDVI === null || previousNDVI === null) return null
    return currentNDVI - previousNDVI
  }, [currentNDVI, previousNDVI])

  const handleRefresh = useCallback(async () => {
    if (selectedFarmId) {
      await refetch()
      await collect(selectedFarmId, {
        start_date: dateRange.start,
        end_date: dateRange.end
      })
    }
  }, [selectedFarmId, refetch, collect, dateRange.start, dateRange.end])

  const handleFarmChange = (farmId) => {
    selectFarm(farmId)
    setSelectedDate(null)
    setCompareDate(null)
    setShowFarmSelector(false)
  }

  const getCloudClass = (cover) => {
    if (cover < 10) return 'low'
    if (cover < 30) return 'medium'
    return 'high'
  }

  const getNDVIStatus = (ndvi) => {
    if (ndvi === null) return 'inconnu'
    if (ndvi < 0.2) return 'très faible'
    if (ndvi < 0.4) return 'faible'
    if (ndvi < 0.6) return 'modérée'
    if (ndvi < 0.8) return 'vigoureuse'
    return 'très vigoureuse'
  }

  const getNDVIDescription = (ndvi, change) => {
    if (ndvi === null) return 'Aucune donnée NDVI disponible pour cette date.'
    if (ndvi < 0.3) return 'Végétation très clairsemée ou sol nu. Vérifier l\'état des cultures ou la période de jachère.'
    if (ndvi < 0.5) return 'Végétation en développement ou culture à stade précoce. Surveillance de la croissance recommandée.'
    if (ndvi < 0.7) return 'Bonne couverture végétale. Culture en croissance active.'
    return 'Excellente vigueur végétative. Culture dense et en bonne santé.'
  }

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  const formatMonthYear = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' })
  }

  // Loading skeleton
  if (loading && !ndviTimeSeries.length) {
    return (
      <div className="monitoring">
        <div className="page-header">
          <div>
            <h1>Surveillance végétale</h1>
            <p className="page-subtitle">{selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country}</p>
          </div>
          <div className="header-actions">
            <button className="btn btn-secondary" onClick={handleRefresh} disabled={collecting}>
              <RefreshCw size={18} className={collecting ? 'spinning' : ''} aria-hidden="true" />
              {collecting ? 'Actualisation...' : 'Actualiser'}
            </button>
          </div>
        </div>
        <div className="skeleton-grid">
          <div className="summary-skeleton card">
            <div className="skeleton skeleton-value"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-trend"></div>
          </div>
          <div className="summary-skeleton card">
            <div className="skeleton skeleton-value"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-trend"></div>
          </div>
          <div className="summary-skeleton card">
            <div className="skeleton skeleton-value"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-trend"></div>
          </div>
          <div className="chart-skeleton card" style={{ gridColumn: '1 / -1' }}>
            <div className="skeleton skeleton-chart"></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="monitoring">
      <div className="page-header">
        <div>
          <h1>Surveillance végétale</h1>
          <p className="page-subtitle">
            {selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country}
            <button className="farm-switch-btn" onClick={() => setShowFarmSelector(true)}>
              <MapPin size={14} /> Changer
            </button>
          </p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleRefresh} disabled={collecting || loading}>
            <RefreshCw size={18} className={collecting ? 'spinning' : ''} aria-hidden="true" />
            {collecting ? 'Actualisation...' : 'Actualiser'}
          </button>
          <button className="btn btn-primary" disabled={!ndviTimeSeries.length}>
            <Download size={18} aria-hidden="true" />
            Exporter données
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-warning" role="alert">
          <AlertTriangle size={20} />
          <div>
            <strong>Erreur de chargement</strong>
            <p>{error}</p>
            <button className="btn btn-ghost btn-sm" onClick={refetch}>Réessayer</button>
          </div>
        </div>
      )}

      <div className="monitoring-toolbar">
        <div className="farm-selector">
          <MapPin size={18} aria-hidden="true" />
          <div className="select-wrapper">
            <select
              className="input"
              value={selectedFarmId || ''}
              onChange={(e) => handleFarmChange(e.target.value)}
              aria-label="Sélectionner une exploitation"
            >
              <option value="">Sélectionner une exploitation</option>
              {farms.map(farm => (
                <option key={farm.id} value={farm.id} selected={farm.id === selectedFarmId}>
                  {farm.name} ({farm.area_hectares} ha)
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
        </div>

        <div className="toolbar-filters">
          <div className="filter-group">
            <label htmlFor="cloud-cover" className="label">Couverture nuageuse max</label>
            <select
              id="cloud-cover"
              className="input"
              value={cloudCoverMax}
              onChange={(e) => setCloudCoverMax(parseInt(e.target.value, 10))}
              style={{ width: 'auto' }}
            >
              <option value={10}>10%</option>
              <option value={20}>20%</option>
              <option value={30}>30%</option>
              <option value={50}>50%</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="date-start" className="label">Du</label>
            <input
              id="date-start"
              type="date"
              className="input"
              value={dateRange.start || ''}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value || null }))}
              style={{ width: '140px' }}
            />
            <label htmlFor="date-end" className="label" style={{ marginLeft: '8px' }}>Au</label>
            <input
              id="date-end"
              type="date"
              className="input"
              value={dateRange.end || ''}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value || null }))}
              style={{ width: '140px' }}
            />
          </div>
        </div>

        <div className="view-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={activeView === 'timeseries'}
            className={`view-tab ${activeView === 'timeseries' ? 'active' : ''}`}
            onClick={() => { setActiveView('timeseries'); setCompareDate(null); }}
            disabled={!ndviTimeSeries.length}
          >
            <Layers size={16} aria-hidden="true" />
            Série temporelle
          </button>
          <button
            role="tab"
            aria-selected={activeView === 'map'}
            className={`view-tab ${activeView === 'map' ? 'active' : ''}`}
            onClick={() => setActiveView('map')}
            disabled={!selectedFarm?.geometry && !selectedFarm?.latitude}
          >
            <MapPin size={16} aria-hidden="true" />
            Carte
          </button>
          <button
            role="tab"
            aria-selected={activeView === 'compare'}
            className={`view-tab ${activeView === 'compare' ? 'active' : ''}`}
            onClick={() => setActiveView('compare')}
            disabled={!ndviTimeSeries.length}
          >
            <Eye size={16} aria-hidden="true" />
            Comparaison
          </button>
        </div>
      </div>

      <div className="monitoring-content">
        {activeView === 'timeseries' && (
          <section className="timeseries-view" aria-labelledby="ts-title">
            <div className="timeseries-header">
              <h2 id="ts-title">Évolution du NDVI</h2>
              <div className="date-nav">
                <select
                  className="input"
                  value={selectedDate || ''}
                  onChange={(e) => setSelectedDate(e.target.value || null)}
                  style={{ width: 'auto', minWidth: '200px' }}
                  aria-label="Sélectionner une date"
                  disabled={availableDates.length === 0}
                >
                  <option value="">Sélectionner une date</option>
                  {availableDates.map((d) => {
                    const point = ndviTimeSeries.find(p => p.date === d)
                    return (
                      <option key={d} value={d}>
                        {formatDate(d)} (NDVI: {point?.ndvi?.toFixed(2) ?? 'N/A'}, ☁ {point?.cloudCover ?? 0}%)
                      </option>
                    )
                  })}
                </select>
              </div>
            </div>

            {ndviTimeSeries.length === 0 ? (
              <div className="empty-state card" style={{ gridColumn: '1 / -1' }}>
                <p>Aucune image satellite disponible pour cette exploitation.</p>
                <p className="empty-hint">Cliquez sur "Actualiser" pour lancer la collecte de données Sentinel-2 / Landsat.</p>
                <button className="btn btn-primary" onClick={handleRefresh} disabled={collecting}>
                  <RefreshCw size={18} className={collecting ? 'spinning' : ''} />
                  {collecting ? 'Collecte en cours...' : 'Lancer la collecte'}
                </button>
              </div>
            ) : (
              <div className="timeseries-grid">
                <div className="timeseries-main">
                  <div className="ndvi-summary-cards">
                    <article className="summary-card">
                      <div className="summary-value">{currentNDVI !== null ? currentNDVI.toFixed(2) : '—'}</div>
                      <div className="summary-label">NDVI actuel</div>
                      <div className={`summary-trend ${ndviChange === null ? 'neutral' : ndviChange >= 0 ? 'positive' : 'negative'}`}>
                        {ndviChange === null ? '—' : (ndviChange >= 0 ? '+' : '')}{ndviChange?.toFixed(2) ?? '—'} vs période précédente
                      </div>
                    </article>
                    <article className="summary-card">
                      <div className="summary-value">{ndviStatistics?.mean?.toFixed(2) ?? '—'}</div>
                      <div className="summary-label">Moyenne période</div>
                      <div className="summary-trend neutral">{ndviStatistics?.count ?? 0} observations</div>
                    </article>
                    <article className="summary-card">
                      <div className="summary-value">{ndviStatistics?.max?.toFixed(2) ?? '—'}</div>
                      <div className="summary-label">Pic période</div>
                      <div className="summary-trend neutral">
                        {ndviStatistics?.latest !== null ? `Dernier: ${ndviStatistics.latest.toFixed(2)}` : '—'}
                      </div>
                    </article>
                  </div>

                  <div className="chart-card card">
                    <div className="card-body">
                      <div className="chart-container" style={{ height: 350 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={ndviTimeSeries} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id="ndviGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4CAF50" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#4CAF50" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" vertical={false} />
                            <XAxis
                              dataKey="date"
                              tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => formatMonthYear(v)}
                            />
                            <YAxis
                              domain={[0, 1]}
                              tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => v.toFixed(1)}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "var(--color-bg-elevated)",
                                border: "1px solid var(--color-border-light)",
                                borderRadius: "10px",
                                boxShadow: "var(--shadow-md)"
                              }}
                              labelStyle={{ color: "var(--color-text)", fontWeight: 600 }}
                              formatter={(value) => [value.toFixed(3), 'NDVI']}
                              labelFormatter={(v) => new Date(v).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                            />
                            <Area
                              type="monotone"
                              dataKey="ndvi"
                              stroke="#4CAF50"
                              strokeWidth={2}
                              fillOpacity={1}
                              fill="url(#ndviGradient)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <p className="chart-source">
                        Source: ESA Sentinel-2 (10m) / NASA Landsat (30m) •
                        {ndviTimeSeries.filter(d => d.source === 'Sentinel-2').length} Sentinel-2,
                        {ndviTimeSeries.filter(d => d.source === 'Landsat').length} Landsat
                      </p>
                    </div>
                  </div>
                </div>

                <aside className="timeseries-sidebar">
                  <section className="card" aria-labelledby="available-title">
                    <header className="card-header">
                      <h3 id="available-title">Images disponibles</h3>
                    </header>
                    <div className="card-body">
                      <ul className="image-list">
                        {availableDates.map((date) => {
                          const point = ndviTimeSeries.find(d => d.date === date)
                          return (
                            <li key={date} className={selectedDate === date ? 'active' : ''}>
                              <button
                                className="image-item"
                                onClick={() => setSelectedDate(date)}
                                aria-pressed={selectedDate === date}
                              >
                                <span className="image-date">{formatDate(date)}</span>
                                <span className="image-source">{point?.source || 'Satellite'}</span>
                                <span className={`image-cloud ${getCloudClass(point?.cloudCover || 0)}`}>
                                  ☁ {point?.cloudCover || 0}%
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  </section>

                  <section className="card" aria-labelledby="interpret-title">
                    <header className="card-header">
                      <h3 id="interpret-title">Interprétation</h3>
                    </header>
                    <div className="card-body">
                      <div className="interpretation">
                        <p><strong>NDVI {currentNDVI !== null ? currentNDVI.toFixed(2) : 'N/A'}</strong> - Végétation <strong>{getNDVIStatus(currentNDVI)}</strong></p>
                        <p>{getNDVIDescription(currentNDVI, ndviChange)}</p>
                        <div className="interpretation-note">
                          <CheckCircle size={14} aria-hidden="true" />
                          <span>Une variation du NDVI ne constitue pas un diagnostic de maladie ou carence. C'est un signal nécessitant une vérification terrain.</span>
                        </div>
                      </div>
                    </div>
                  </section>
                </aside>
              </div>
            )}
          </section>
        )}

        {activeView === 'map' && (
          <section className="map-view" aria-labelledby="map-title">
            <div className="map-controls">
              <div className="map-date-selector">
                <label htmlFor="map-date" className="label">Date de l'image</label>
                <select
                  id="map-date"
                  className="input"
                  value={selectedDate || ''}
                  onChange={(e) => setSelectedDate(e.target.value || null)}
                  style={{ width: 'auto', minWidth: '200px' }}
                  disabled={availableDates.length === 0}
                >
                  <option value="">Sélectionner une date</option>
                  {availableDates.map((d) => (
                    <option key={d} value={d}>{formatDate(d)}</option>
                  ))}
                </select>
              </div>
              <div className="map-legend-inline">
                <span>NDVI:</span>
                <div className="legend-gradient-mini"></div>
                <span>-0.1 → 1.0</span>
              </div>
            </div>
            <div className="map-container-large">
              {selectedFarm?.geometry ? (
                <MapContainer
                  center={selectedFarm.geometry.type === 'Point'
                    ? [selectedFarm.geometry.coordinates[1], selectedFarm.geometry.coordinates[0]]
                    : [selectedFarm.latitude, selectedFarm.longitude]
                  }
                  zoom={14}
                  scrollWheelZoom={true}
                  style={{ width: '100%', height: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {selectedFarm.geometry.type === 'Polygon' && (
                    <Polygon
                      positions={selectedFarm.geometry.coordinates[0].map(c => [c[1], c[0]])}
                      color="#1B4D2E"
                      fillColor="#4CAF50"
                      fillOpacity={0.15}
                      weight={2}
                      dashArray="8, 4"
                    />
                  )}
                  {selectedFarm.geometry.type === 'Point' && (
                    <Polygon
                      positions={[
                        [selectedFarm.geometry.coordinates[1] - 0.002, selectedFarm.geometry.coordinates[0] - 0.002],
                        [selectedFarm.geometry.coordinates[1] - 0.002, selectedFarm.geometry.coordinates[0] + 0.002],
                        [selectedFarm.geometry.coordinates[1] + 0.002, selectedFarm.geometry.coordinates[0] + 0.002],
                        [selectedFarm.geometry.coordinates[1] + 0.002, selectedFarm.geometry.coordinates[0] - 0.002],
                        [selectedFarm.geometry.coordinates[1] - 0.002, selectedFarm.geometry.coordinates[0] - 0.002],
                      ]}
                      color="#1B4D2E"
                      fillColor="#4CAF50"
                      fillOpacity={0.15}
                      weight={2}
                      dashArray="8, 4"
                    />
                  )}
                </MapContainer>
              ) : (
                <div className="map-placeholder">
                  <MapPin size={48} />
                  <p>Géométrie de parcelle non disponible pour cette exploitation.</p>
                  <p className="map-placeholder-hint">Ajoutez une géométrie dans les détails de l'exploitation.</p>
                </div>
              )}
              <div className="ndvi-map-overlay">
                <div className="ndvi-legend-full">
                  <div className="legend-title">NDVI - {selectedDate ? formatDate(selectedDate) : 'Sélectionnez une date'}</div>
                  <div className="legend-gradient-full"></div>
                  <div className="legend-labels-full">
                    <span>Faible (-0.1)</span>
                    <span>Moyen (0.3)</span>
                    <span>Élevé (0.6)</span>
                    <span>Très élevé (0.9)</span>
                  </div>
                  <p className="legend-disclaimer">Simulation - Données réelles via API Sentinel Hub / Google Earth Engine</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {activeView === 'compare' && (
          <section className="compare-view" aria-labelledby="compare-title">
            <div className="compare-controls">
              <h2 id="compare-title">Comparaison de périodes</h2>
              <div className="compare-date-pickers">
                <div className="date-picker">
                  <label htmlFor="compare-date-1" className="label">Période A</label>
                  <select
                    id="compare-date-1"
                    className="input"
                    value={selectedDate || ''}
                    onChange={(e) => setSelectedDate(e.target.value || null)}
                    disabled={availableDates.length === 0}
                  >
                    <option value="">Sélectionner...</option>
                    {availableDates.map((d) => (
                      <option key={d} value={d}>{formatDate(d)}</option>
                    ))}
                  </select>
                </div>
                <div className="date-picker">
                  <label htmlFor="compare-date-2" className="label">Période B</label>
                  <select
                    id="compare-date-2"
                    className="input"
                    value={compareDate || ''}
                    onChange={(e) => setCompareDate(e.target.value || null)}
                    disabled={availableDates.length === 0}
                  >
                    <option value="">Sélectionner...</option>
                    {availableDates.map((d) => (
                      <option key={d} value={d}>{formatDate(d)}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {compareDate && selectedDate && (
              <div className="compare-results">
                <div className="compare-card">
                  <h3>Période A: {formatDate(selectedDate)}</h3>
                  <div className="compare-ndvi">{ndviTimeSeries.find(d => d.date === selectedDate)?.ndvi?.toFixed(3) ?? 'N/A'}</div>
                </div>
                <div className="compare-card">
                  <h3>Période B: {formatDate(compareDate)}</h3>
                  <div className="compare-ndvi">{ndviTimeSeries.find(d => d.date === compareDate)?.ndvi?.toFixed(3) ?? 'N/A'}</div>
                </div>
                <div className="compare-card diff">
                  <h3>Différence</h3>
                  <div className={`compare-ndvi ${((ndviTimeSeries.find(d => d.date === selectedDate)?.ndvi || 0) - (ndviTimeSeries.find(d => d.date === compareDate)?.ndvi || 0)) >= 0 ? 'positive' : 'negative'}`}>
                    {((ndviTimeSeries.find(d => d.date === selectedDate)?.ndvi || 0) - (ndviTimeSeries.find(d => d.date === compareDate)?.ndvi || 0)) >= 0 ? '+' : ''}
                    {((ndviTimeSeries.find(d => d.date === selectedDate)?.ndvi || 0) - (ndviTimeSeries.find(d => d.date === compareDate)?.ndvi || 0)).toFixed(3)}
                  </div>
                </div>
              </div>
            )}

            <div className="compare-chart card">
              <div className="card-body">
                <div className="chart-container" style={{ height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={ndviTimeSeries} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatMonthYear(v)}
                      />
                      <YAxis
                        domain={[0, 1]}
                        tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => v.toFixed(1)}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--color-bg-elevated)",
                          border: "1px solid var(--color-border-light)",
                          borderRadius: "10px",
                          boxShadow: "var(--shadow-md)"
                        }}
                        formatter={(value) => [value.toFixed(3), 'NDVI']}
                        labelFormatter={(v) => new Date(v).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                      />
                      <Line
                        type="monotone"
                        dataKey="ndvi"
                        stroke="#4CAF50"
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        name="NDVI"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="chart-source">Sélectionnez deux périodes ci-dessus pour comparer leurs valeurs NDVI</p>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}