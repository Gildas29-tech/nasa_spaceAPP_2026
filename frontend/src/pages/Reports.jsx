import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  Download,
  Calendar,
  Clock,
  Eye,
  Edit,
  Trash2,
  Plus,
  Search,
  Filter,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
  MapPin,
  Leaf,
  Droplets,
  Sun,
  Loader,
  XCircle,
  RefreshCw,
  Trash,
} from 'lucide-react'
import { useFarmContext, useReportsData } from '../hooks/useApi'
import './Reports.css'

const reportTypesConfig = {
  full: { label: 'Diagnostic complet', icon: FileText, color: 'var(--color-primary)' },
  climate: { label: 'Analyse climatique', icon: Sun, color: '#F59E0B' },
  vegetation: { label: 'Suivi végétale', icon: Leaf, color: '#4CAF50' },
  water: { label: 'Ressources en eau', icon: Droplets, color: '#3B82F6' },
  crop_comparison: { label: 'Comparaison cultures', icon: ChevronRight, color: '#8B5CF6' },
}

export default function Reports() {
  const { farms, selectedFarm, selectedFarmId, selectFarm, loading: farmsLoading, refetch: refetchFarms } = useFarmContext()
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [farmFilter, setFarmFilter] = useState('all')
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [generatingReportId, setGeneratingReportId] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [showFarmSelector, setShowFarmSelector] = useState(false)

  const {
    reports,
    total,
    statistics,
    types,
    loading,
    error,
    loadReports,
    generateReport,
    downloadReport,
    deleteReport,
  } = useReportsData({})

  // Auto-select first farm if available
  useEffect(() => {
    if (!selectedFarmId && farms.length > 0) {
      selectFarm(farms[0].id)
    } else if (!selectedFarmId && farms.length === 0 && !farmsLoading) {
      setShowFarmSelector(true)
    }
  }, [farms, selectedFarmId, farmsLoading, selectFarm])

  // Build filter options from real data
  const availableTypes = useMemo(() => {
    const typeSet = new Set(reports.map(r => r.type).filter(Boolean))
    return Array.from(typeSet).sort()
  }, [reports])

  const availableFarms = useMemo(() => {
    const farmMap = new Map()
    reports.forEach(r => {
      if (r.farm_id && !farmMap.has(r.farm_id)) {
        farmMap.set(r.farm_id, { id: r.farm_id, name: r.farm_name || `Exploitation ${r.farm_id}` })
      }
    })
    return Array.from(farmMap.values())
  }, [reports])

  const filteredReports = useMemo(() => {
    return reports.filter(report => {
      const matchesSearch = searchTerm === '' ||
        (report.title && report.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (report.farm_name && report.farm_name.toLowerCase().includes(searchTerm.toLowerCase()))
      const matchesType = typeFilter === 'all' || report.type === typeFilter
      const matchesFarm = farmFilter === 'all' || report.farm_id === farmFilter
      return matchesSearch && matchesType && matchesFarm
    })
  }, [reports, searchTerm, typeFilter, farmFilter])

  const handleGenerate = useCallback(async (formData) => {
    const reportData = {
      farm_id: formData.farm_id,
      title: formData.title || `${reportTypesConfig[formData.type]?.label} - ${new Date().toLocaleDateString('fr-FR')}`,
      type: formData.type,
      period_start: formData.period_start,
      period_end: formData.period_end,
      sections: formData.sections,
      template_used: formData.template_used,
    }

    setGeneratingReportId('pending')
    try {
      const result = await generateReport(reportData)
      setGeneratingReportId(null)
      setShowGenerateModal(false)
      // Refresh reports list
      await loadReports()
      return result
    } catch (err) {
      setGeneratingReportId(null)
      throw err
    }
  }, [generateReport, loadReports])

  const handleDownload = useCallback(async (reportId) => {
    try {
      await downloadReport(reportId)
    } catch (err) {
      console.error('Download failed:', err)
      alert('Échec du téléchargement: ' + err.message)
    }
  }, [downloadReport])

  const handleDelete = useCallback(async (reportId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce rapport ?')) return
    try {
      await deleteReport(reportId)
      await loadReports()
    } catch (err) {
      console.error('Delete failed:', err)
      alert('Échec de la suppression: ' + err.message)
    }
  }, [deleteReport, loadReports])

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed': return 'badge-success'
      case 'generating': return 'badge-info'
      case 'pending': return 'badge-warning'
      case 'failed': return 'badge-danger'
      default: return 'badge-info'
    }
  }

  const getStatusLabel = (status) => {
    switch (status) {
      case 'completed': return 'Terminé'
      case 'generating': return 'Génération...'
      case 'pending': return 'En attente'
      case 'failed': return 'Échec'
      default: return status
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  }

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '—'
    const d = new Date(dateStr)
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' à ' +
           d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  }

  const getTypeDescription = (type) => {
    const descriptions = {
      full: 'Rapport complet incluant climat, végétation, eau, risques, cultures et recommandations',
      climate: 'Analyse détaillée des températures, précipitations et variables climatiques',
      vegetation: 'Évolution du NDVI, détection d\'anomalies, comparaison multi-périodes',
      water: 'Précipitations, humidité des sols, bilan hydrique, risques de sécheresse',
      crop_comparison: 'Évaluation comparative de plusieurs cultures selon l\'adéquation pédoclimatique',
    }
    return descriptions[type] || ''
  }

  // If no farms exist, show empty state
  if (!farmsLoading && farms.length === 0 && !showFarmSelector) {
    return (
      <div className="reports">
        <div className="page-header">
          <div>
            <h1>Rapports</h1>
            <p className="page-subtitle">Consultez, générez et exportez vos analyses agricoles</p>
          </div>
        </div>
        <div className="empty-state card">
          <div className="empty-state-icon">
            <FileText size={48} />
          </div>
          <h2>Aucune exploitation enregistrée</h2>
          <p>Créez votre première exploitation pour générer des rapports</p>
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
      <div className="reports">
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

  // Loading skeleton
  if (loading && !reports.length) {
    return (
      <div className="reports">
        <div className="page-header">
          <div>
            <h1>Rapports</h1>
            <p className="page-subtitle">{selectedFarm?.name} • {selectedFarm?.region}, {selectedFarm?.country}</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowGenerateModal(true)} disabled>
            <Plus size={18} aria-hidden="true" />
            Générer un rapport
          </button>
        </div>
        <div className="skeleton-grid">
          {[1,2,3,4].map(i => (
            <article key={i} className="report-skeleton card">
              <div className="skeleton skeleton-badge"></div>
              <div className="skeleton skeleton-title"></div>
              <div className="skeleton skeleton-text"></div>
              <div className="skeleton skeleton-text"></div>
              <div className="skeleton skeleton-text"></div>
              <div className="skeleton skeleton-text"></div>
              <div className="skeleton skeleton-text"></div>
              <div className="skeleton skeleton-text"></div>
            </article>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="reports">
      <div className="page-header">
        <div>
          <h1>Rapports</h1>
          <p className="page-subtitle">
            {selectedFarm?.name ? `${selectedFarm.name} • ${selectedFarm.region}, ${selectedFarm.country}` : 'Toutes les exploitations'}
            <button className="farm-switch-btn" onClick={() => setShowFarmSelector(true)}>
              <MapPin size={14} /> Changer
            </button>
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowGenerateModal(true)} disabled={farms.length === 0}>
          <Plus size={18} aria-hidden="true" />
          Générer un rapport
        </button>
      </div>

      {error && (
        <div className="alert alert-warning" role="alert">
          <AlertTriangle size={20} />
          <div>
            <strong>Erreur de chargement</strong>
            <p>{error}</p>
            <button className="btn btn-ghost btn-sm" onClick={loadReports}>Réessayer</button>
          </div>
        </div>
      )}

      <div className="reports-toolbar">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Rechercher un rapport..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input"
            style={{ width: 'auto', minWidth: '250px' }}
          />
        </div>
        <div className="filter-group">
          <select
            className="input"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{ width: 'auto', minWidth: '180px' }}
          >
            <option value="all">Tous les types</option>
            {availableTypes.map(key => (
              <option key={key} value={key}>{reportTypesConfig[key]?.label || key}</option>
            ))}
          </select>
          <select
            className="input"
            value={farmFilter}
            onChange={(e) => setFarmFilter(e.target.value)}
            style={{ width: 'auto', minWidth: '180px' }}
          >
            <option value="all">Toutes les exploitations</option>
            {availableFarms.map(farm => (
              <option key={farm.id} value={farm.id}>{farm.name}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredReports.length > 0 ? (
        <div className="reports-grid">
          {filteredReports.map((report) => {
            const ReportIcon = reportTypesConfig[report.type]?.icon || FileText
            const reportColor = reportTypesConfig[report.type]?.color || 'var(--color-primary)'
            return (
              <article key={report.id} className="report-card card">
                <div className="report-card-header">
                  <div className="report-type-badge" style={{ background: reportColor }}>
                    <ReportIcon size={16} color="white" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="report-title">{report.title || 'Sans titre'}</h3>
                    <p className="report-farm">
                      <MapPin size={14} aria-hidden="true" />
                      {report.farm_name || `Exploitation ${report.farm_id}`}
                    </p>
                  </div>
                </div>

                <div className="report-meta">
                  <div className="meta-item">
                    <Calendar size={14} aria-hidden="true" />
                    <span>{formatDateTime(report.created_at)}</span>
                  </div>
                  <div className="meta-item">
                    <FileText size={14} aria-hidden="true" />
                    <span>{report.pages || '—'} pages • {report.file_size ? `${(report.file_size / 1024 / 1024).toFixed(1)} MB` : '—'}</span>
                  </div>
                  <div className="meta-item">
                    <Leaf size={14} aria-hidden="true" />
                    <span>Période: {report.period_start ? `${formatDate(report.period_start)} → ${formatDate(report.period_end)}` : '—'}</span>
                  </div>
                </div>

                <div className="report-status-row">
                  <span className={`badge ${getStatusBadge(report.status)}`}>{getStatusLabel(report.status)}</span>
                  {report.alerts_count !== undefined && (
                    <span className="stat">
                      <AlertTriangle size={12} aria-hidden="true" />
                      {report.alerts_count} alerte{report.alerts_count > 1 ? 's' : ''}
                    </span>
                  )}
                  {report.indicators_count !== undefined && (
                    <span className="stat">
                      <CheckCircle size={12} aria-hidden="true" />
                      {report.indicators_count} indicateurs
                    </span>
                  )}
                </div>

                <footer className="report-actions">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleDownload(report.id)}
                    disabled={report.status !== 'completed' || generatingReportId === report.id}
                  >
                    <Download size={14} aria-hidden="true" />
                    {report.status === 'completed' ? 'Télécharger PDF' : 'En attente'}
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => { /* preview functionality */ }}
                    disabled={report.status !== 'completed'}
                  >
                    <Eye size={14} aria-hidden="true" />
                    Aperçu
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDelete(report.id)}
                    disabled={generatingReportId === report.id}
                  >
                    <Trash size={14} aria-hidden="true" />
                    Supprimer
                  </button>
                </footer>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-state card" style={{ textAlign: 'center', padding: 'var(--spacing-xxl)' }}>
          <FileText size={64} className="empty-state-icon" aria-hidden="true" />
          <h3 className="empty-state-title">Aucun rapport trouvé</h3>
          <p className="empty-state-text">
            {searchTerm || typeFilter !== 'all' || farmFilter !== 'all'
              ? 'Essayez de modifier vos filtres de recherche.'
              : 'Générez votre premier rapport en cliquant sur le bouton ci-dessus.'}
          </p>
          {!searchTerm && typeFilter === 'all' && farmFilter === 'all' && (
            <button className="btn btn-primary" onClick={() => setShowGenerateModal(true)} disabled={farms.length === 0}>
              <Plus size={18} aria-hidden="true" />
              Générer un rapport
            </button>
          )}
        </div>
      )}

      {showGenerateModal && (
        <div className="modal-overlay" onClick={() => setShowGenerateModal(false)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="generate-title">
            <header className="modal-header">
              <h2 id="generate-title">Générer un nouveau rapport</h2>
              <button className="icon-btn" onClick={() => setShowGenerateModal(false)} aria-label="Fermer">
                <XCircle size={20} />
              </button>
            </header>
            <GenerateReportForm
              farms={farms}
              reportTypes={reportTypesConfig}
              onSubmit={handleGenerate}
              onCancel={() => setShowGenerateModal(false)}
              generating={generatingReportId === 'pending'}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// Separate form component for better organization
function GenerateReportForm({ farms, reportTypes, onSubmit, onCancel, generating }) {
  const [formData, setFormData] = useState({
    farm_id: farms[0]?.id || '',
    title: '',
    type: 'full',
    period_start: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    period_end: new Date().toISOString().split('T')[0],
    sections: ['executive_summary', 'climate', 'vegetation', 'risks', 'water', 'data_sources'],
    template_used: 'standard',
  })
  const [errors, setErrors] = useState({})

  const validate = () => {
    const newErrors = {}
    if (!formData.farm_id) newErrors.farm_id = 'Exploitation requise'
    if (!formData.period_start) newErrors.period_start = 'Date de début requise'
    if (!formData.period_end) newErrors.period_end = 'Date de fin requise'
    if (new Date(formData.period_start) > new Date(formData.period_end)) {
      newErrors.period_end = 'La date de fin doit être postérieure à la date de début'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    try {
      await onSubmit(formData)
    } catch (err) {
      // Error handled in parent
    }
  }

  const toggleSection = (section) => {
    setFormData(prev => ({
      ...prev,
      sections: prev.sections.includes(section)
        ? prev.sections.filter(s => s !== section)
        : [...prev.sections, section]
    }))
  }

  return (
    <form onSubmit={handleSubmit} className="modal-body">
      <div className="form-group">
        <label className="label">Exploitation *</label>
        <select className="input" value={formData.farm_id} onChange={(e) => setFormData(prev => ({ ...prev, farm_id: e.target.value }))} required disabled={farms.length <= 1}>
          <option value="">Sélectionner...</option>
          {farms.map(farm => (
            <option key={farm.id} value={farm.id}>{farm.name} ({farm.area_hectares} ha)</option>
          ))}
        </select>
        {errors.farm_id && <p className="form-error">{errors.farm_id}</p>}
      </div>

      <div className="form-group">
        <label className="label">Titre</label>
        <input
          type="text"
          className="input"
          value={formData.title}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          placeholder={reportTypes[formData.type]?.label + ' - ' + new Date().toLocaleDateString('fr-FR')}
        />
      </div>

      <div className="form-group">
        <label className="label">Type de rapport *</label>
        <div className="report-type-options">
          {Object.entries(reportTypes).map(([key, value]) => (
            <label key={key} className="type-option">
              <input
                type="radio"
                name="reportType"
                value={key}
                checked={formData.type === key}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value }))}
              />
              <div className="type-option-content" style={{ borderColor: value.color }}>
                <value.icon size={20} style={{ color: value.color }} aria-hidden="true" />
                <div>
                  <strong>{value.label}</strong>
                  <p>{getTypeDescription(key)}</p>
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="period-start" className="label">Date de début *</label>
          <input
            type="date"
            id="period-start"
            className="input"
            value={formData.period_start}
            onChange={(e) => setFormData(prev => ({ ...prev, period_start: e.target.value }))}
            required
          />
          {errors.period_start && <p className="form-error">{errors.period_start}</p>}
        </div>
        <div className="form-group">
          <label htmlFor="period-end" className="label">Date de fin *</label>
          <input
            type="date"
            id="period-end"
            className="input"
            value={formData.period_end}
            onChange={(e) => setFormData(prev => ({ ...prev, period_end: e.target.value }))}
            required
            max={new Date().toISOString().split('T')[0]}
          />
          {errors.period_end && <p className="form-error">{errors.period_end}</p>}
        </div>
      </div>

      <div className="form-group">
        <label className="label">Sections à inclure</label>
        <div className="checkbox-group">
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('executive_summary')} onChange={() => toggleSection('executive_summary')} />
            <span>Résumé exécutif</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('climate')} onChange={() => toggleSection('climate')} />
            <span>Conditions climatiques</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('vegetation')} onChange={() => toggleSection('vegetation')} />
            <span>Indicateurs végétatifs (NDVI)</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('risks')} onChange={() => toggleSection('risks')} />
            <span>Analyse des risques</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('water')} onChange={() => toggleSection('water')} />
            <span>Ressources en eau</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('crop_comparison')} onChange={() => toggleSection('crop_comparison')} />
            <span>Comparaison cultures</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('recommendations')} onChange={() => toggleSection('recommendations')} />
            <span>Recommandations d'adaptation</span>
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.sections.includes('data_sources')} onChange={() => toggleSection('data_sources')} />
            <span>Limites et sources des données</span>
          </label>
        </div>
      </div>

      <div className="form-help">
        <p><strong>Note:</strong> La génération prend environ 30-60 secondes. Le PDF sera téléchargeable automatiquement une fois prêt.</p>
      </div>

      <footer className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={generating}>
          Annuler
        </button>
        <button type="submit" className="btn btn-primary" disabled={generating}>
          {generating ? (
            <>
              <Loader className="spin" size={18} aria-hidden="true" />
              Génération en cours...
            </>
          ) : (
            <>
              <FileText size={18} aria-hidden="true" />
              Générer le PDF
            </>
          )}
        </button>
      </footer>
    </form>
  )
}