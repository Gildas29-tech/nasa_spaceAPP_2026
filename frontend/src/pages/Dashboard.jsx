import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Sun,
  CloudRain,
  Droplets,
  Leaf,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Calendar,
  Clock,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  MapPin,
  BarChart2,
  Plus,
  Loader,
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import { useFarmContext, useDashboardData, useAnalysisCollection } from '../hooks/useApi'
import './Dashboard.css'

const periodOptions = [
  { value: '30', label: '30 derniers jours' },
  { value: '90', label: '3 derniers mois' },
  { value: '180', label: '6 derniers mois' },
  { value: '365', label: '12 derniers mois' },
]

export default function Dashboard() {
  const navigate = useNavigate()
  const { farms, selectedFarm, selectedFarmId, selectFarm, loading: farmsLoading, refetch: refetchFarms } = useFarmContext()
  const [activePeriod, setActivePeriod] = useState('365')
  const [showFarmSelector, setShowFarmSelector] = useState(false)

  const periodDays = parseInt(activePeriod, 10)
  const { climateSummary, monthlyClimate, alerts, indicators, loading, error, refetch } = useDashboardData(selectedFarmId, periodDays)

  const { collecting, collect } = useAnalysisCollection()

  // Auto-select first farm if available and none selected
  useEffect(() => {
    if (!selectedFarmId && farms.length > 0) {
      selectFarm(farms[0].id)
    } else if (!selectedFarmId && farms.length === 0) {
      setShowFarmSelector(true)
    }
  }, [farms, selectedFarmId, selectFarm])

  const handleRefresh = async () => {
    if (selectedFarmId) {
      await refetch()
      await collect(selectedFarmId, { days: periodDays })
    }
  }

  const handleFarmSelect = (farmId) => {
    selectFarm(farmId)
    setShowFarmSelector(false)
  }

  // If no farms exist, redirect to farms page
  if (!farmsLoading && farms.length === 0 && !showFarmSelector) {
    return (
      <div className="dashboard">
        <div className="empty-state card">
          <div className="empty-state-icon">
            <MapPin size={48} />
          </div>
          <h2>Aucune exploitation enregistrée</h2>
          <p>Créez votre première exploitation pour accéder au tableau de bord</p>
          <button className="btn btn-primary" onClick={() => navigate('/farms')}>
            <Plus size={18} />
            Créer une exploitation
          </button>
        </div>
      </div>
    )
  }

  // Show farm selector modal if no farm selected
  if (showFarmSelector) {
    return (
      <div className="dashboard">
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
                <button className="btn btn-primary" onClick={() => navigate('/farms')}>
                  <Plus size={18} />
                  Créer une exploitation
                </button>
              </div>
            ) : (
              <ul className="farm-selector-list">
                {farms.map(farm => (
                  <li key={farm.id}>
                    <button
                      className="farm-selector-item"
                      onClick={() => handleFarmSelect(farm.id)}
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

  // Render loading skeleton while fetching dashboard data
  if (loading && !climateSummary) {
    return (
      <div className="dashboard">
        <div className="dashboard-header">
          <div>
            <h1>Tableau de bord</h1>
            <p className="dashboard-subtitle">
              {selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country}
            </p>
          </div>
        </div>
        <div className="skeleton-grid">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="indicator-skeleton card">
              <div className="skeleton skeleton-icon"></div>
              <div className="skeleton skeleton-text"></div>
              <div className="skeleton skeleton-value"></div>
            </div>
          ))}
          <div className="chart-skeleton card" style={{ gridColumn: '1 / -1' }}>
            <div className="skeleton skeleton-chart"></div>
          </div>
          <div className="alerts-skeleton card" style={{ gridColumn: '1 / -1' }}>
            {[1, 2, 3].map(i => (
              <div key={i} className="skeleton skeleton-alert"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Transform monthly climate data for chart
  const chartData = useMemo(() => {
    if (!monthlyClimate || !Array.isArray(monthlyClimate)) return []
    return monthlyClimate.map((month, idx) => {
      const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']
      return {
        month: monthNames[idx],
        temp: month.avg_temperature || null,
        temp_max: month.max_temperature || null,
        temp_min: month.min_temperature || null,
        rain: month.total_precipitation || null,
        ndvi: null, // NDVI would come from vegetation analysis
      }
    })
  }, [monthlyClimate])

  // Format last updated date
  const lastUpdated = climateSummary ? new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }) : '—'

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1>Tableau de bord</h1>
          <p className="dashboard-subtitle">
            {selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country} •
            <button className="farm-switch-btn" onClick={() => setShowFarmSelector(true)}>
              <MapPin size={14} /> Changer
            </button>
            • Dernière mise à jour : {lastUpdated}
          </p>
        </div>
        <div className="dashboard-actions">
          <select
            className="period-select"
            value={activePeriod}
            onChange={(e) => setActivePeriod(e.target.value)}
            aria-label="Période d'analyse"
          >
            {periodOptions.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <button className="btn btn-secondary" onClick={handleRefresh} disabled={collecting || loading}>
            <RefreshCw size={18} className={collecting ? 'spinning' : ''} aria-hidden="true" />
            {collecting ? 'Actualisation...' : 'Actualiser'}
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

      <section className="indicators-grid" aria-labelledby="indicators-title">
        <h2 id="indicators-title" className="sr-only">Indicateurs clés</h2>
        <div className="indicators">
          {indicators?.map((indicator, index) => {
            const Icon = indicator.icon
            return (
              <article key={index} className="indicator-card">
                <div className="indicator-icon">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <div className="indicator-content">
                  <p className="indicator-label">{indicator.label}</p>
                  <div className="indicator-value-row">
                    <span className="indicator-value">{indicator.value}</span>
                    <span className={`indicator-trend ${indicator.trendType}`}>
                      {indicator.trendType !== 'neutral' && (
                        indicator.trendType === 'up' ? <TrendingUp size={14} /> : <TrendingDown size={14} />
                      )}
                      {indicator.trend}
                    </span>
                  </div>
                  <p className="indicator-unit">{indicator.unit}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="chart-section card" aria-labelledby="climate-title">
          <header className="chart-header">
            <h2 id="climate-title">Évolution climatique ({periodOptions.find(p => p.value === activePeriod)?.label})</h2>
            <div className="chart-legend">
              <span className="legend-item temp"><span className="legend-dot temp"></span>Temp. moyenne (°C)</span>
              <span className="legend-item rain"><span className="legend-dot rain"></span>Précipitations (mm)</span>
              <span className="legend-item ndvi"><span className="legend-dot ndvi"></span>NDVI</span>
            </div>
          </header>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="rainGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ndviGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4CAF50" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#4CAF50" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  orientation="left"
                  tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
                  axisLine={false}
                  tickLine={false}
                  domain={['auto', 'auto']}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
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
                  itemStyle={{ fontSize: '12px' }}
                  formatter={(value, name) => {
                    if (name === 'temp') return [`${value}°C`, 'Température moy.']
                    if (name === 'temp_max') return [`${value}°C`, 'Température max']
                    if (name === 'temp_min') return [`${value}°C`, 'Température min']
                    if (name === 'rain') return [`${value} mm`, 'Précipitations']
                    if (name === 'ndvi') return [value.toFixed(2), 'NDVI']
                    return [value, name]
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="temp"
                  name="Température moy."
                  stroke="#F59E0B"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#tempGradient)"
                  yAxisId="left"
                />
                <Area
                  type="monotone"
                  dataKey="rain"
                  name="Précipitations"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#rainGradient)"
                  yAxisId="left"
                />
                <Line
                  type="monotone"
                  dataKey="ndvi"
                  name="NDVI"
                  stroke="#4CAF50"
                  strokeWidth={2}
                  dot={false}
                  yAxisId="right"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {chartData.length === 0 && (
            <div className="chart-empty">
              <p>Aucune donnée climatique disponible pour cette période.</p>
              <button className="btn btn-secondary btn-sm" onClick={handleRefresh}>
                <RefreshCw size={14} /> Actualiser
              </button>
            </div>
          )}
        </section>

        <section className="alerts-section card" aria-labelledby="alerts-title">
          <header className="section-header-row">
            <h2 id="alerts-title">Alertes & Notifications</h2>
            <Link to="/monitoring" className="btn btn-ghost btn-sm">
              Voir tout <ChevronRight size={14} />
            </Link>
          </header>
          <div className="alerts-list">
            {alerts.length > 0 ? (
              alerts.map((alert) => (
                <article key={alert.title + alert.date} className={`alert-item alert-${alert.type}`}>
                  <div className="alert-icon">
                    {alert.type === 'warning' && <AlertTriangle size={20} />}
                    {alert.type === 'info' && <Sun size={20} />}
                    {alert.type === 'success' && <TrendingUp size={20} />}
                  </div>
                  <div className="alert-content">
                    <div className="alert-header-row">
                      <h3 className="alert-title">{alert.title}</h3>
                      <span className="alert-confidence">{alert.confidence}% confiance</span>
                    </div>
                    <p className="alert-description">{alert.description}</p>
                    <time className="alert-date" dateTime={alert.date}>
                      <Clock size={12} aria-hidden="true" />
                      {new Date(alert.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </time>
                  </div>
                </article>
              ))
            ) : (
              <div className="alert-empty">
                <p>Aucune alerte pour la période sélectionnée.</p>
                <button className="btn btn-ghost btn-sm" onClick={handleRefresh}>
                  <RefreshCw size={14} /> Actualiser
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="quick-actions card" aria-labelledby="actions-title">
        <h2 id="actions-title" className="sr-only">Actions rapides</h2>
        <div className="actions-grid">
          <Link to="/farms" className="action-card">
            <MapPin size={24} aria-hidden="true" />
            <h3>Mes exploitations</h3>
            <p>Gérer vos parcelles et cultures</p>
            <ChevronRight size={20} aria-hidden="true" />
          </Link>
          <Link to="/monitoring" className="action-card">
            <Leaf size={24} aria-hidden="true" />
            <h3>Surveillance végétale</h3>
            <p>Analyser l'évolution du NDVI</p>
            <ChevronRight size={20} aria-hidden="true" />
          </Link>
          <Link to="/crops" className="action-card">
            <Droplets size={24} aria-hidden="true" />
            <h3>Comparer cultures</h3>
            <p>Évaluer l'adéquation climatique</p>
            <ChevronRight size={20} aria-hidden="true" />
          </Link>
          <Link to="/reports" className="action-card">
            <ExternalLink size={24} aria-hidden="true" />
            <h3>Générer rapport</h3>
            <p>Diagnostic complet en PDF</p>
            <ChevronRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}