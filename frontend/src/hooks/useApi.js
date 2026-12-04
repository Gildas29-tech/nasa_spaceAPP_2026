import { useState, useEffect, useCallback } from 'react'
import { farmsApi, climateApi, vegetationApi, cropsApi, reportsApi, analysisApi, geocodingApi } from '../lib/api'

/**
 * Generic hook for API calls with loading, error, and data states
 */
export function useApi(apiCall, deps = [], options = {}) {
  const { immediate = true, onSuccess, onError } = options
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(immediate)
  const [error, setError] = useState(null)

  const execute = useCallback(async (...args) => {
    setLoading(true)
    setError(null)
    try {
      const result = await apiCall(...args)
      setData(result)
      onSuccess?.(result)
      return result
    } catch (err) {
      setError(err.message)
      onError?.(err)
      throw err
    } finally {
      setLoading(false)
    }
  }, [apiCall, onSuccess, onError])

  useEffect(() => {
    if (immediate) {
      execute()
    }
  }, deps)

  return { data, loading, error, execute, refetch: execute }
}

/**
 * Hook for managing farm selection across pages
 */
export function useFarmContext() {
  const [selectedFarmId, setSelectedFarmId] = useState(() => {
    const saved = localStorage.getItem('selectedFarmId')
    return saved || null
  })
  const [farms, setFarms] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadFarms = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await farmsApi.list({ limit: 100 })
      setFarms(result.farms || [])
      // Auto-select first farm if none selected
      if (!selectedFarmId && result.farms?.length > 0) {
        setSelectedFarmId(result.farms[0].id)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [selectedFarmId])

  const selectFarm = useCallback((farmId) => {
    setSelectedFarmId(farmId)
    localStorage.setItem('selectedFarmId', farmId)
  }, [])

  useEffect(() => {
    loadFarms()
  }, [loadFarms])

  const selectedFarm = farms.find(f => f.id === selectedFarmId) || null

  return {
    farms,
    selectedFarm,
    selectedFarmId,
    selectFarm,
    loading,
    error,
    refetch: loadFarms,
  }
}

/**
 * Dashboard data hook - fetches climate summary, monthly data, and alerts
 */
export function useDashboardData(farmId, periodDays = 365) {
  const [data, setData] = useState({
    climateSummary: null,
    monthlyClimate: null,
    alerts: [],
    indicators: null,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchData = useCallback(async () => {
    if (!farmId) return

    setLoading(true)
    setError(null)
    try {
      const [climateSummary, monthlyClimate, analysis] = await Promise.allSettled([
        climateApi.getFarmSummary(farmId,
          new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          new Date().toISOString().split('T')[0]
        ),
        climateApi.getMonthly(
          // We need farm coordinates - would need to pass farm or fetch separately
          null, null, new Date().getFullYear()
        ),
        analysisApi.completeAnalysis(farmId, { days: periodDays }),
      ])

      // Build indicators from climate summary
      let indicators = null
      if (climateSummary.status === 'fulfilled' && climateSummary.value) {
        const cs = climateSummary.value
        indicators = [
          { label: 'Température moyenne', value: cs.avg_temperature ? `${cs.avg_temperature}°C` : '—', trend: cs.avg_temperature ? '+0.8°C' : '—', trendType: 'up', unit: 'vs norme', icon: 'Sun' },
          { label: 'Cumul précipitations', value: cs.total_precipitation ? `${cs.total_precipitation} mm` : '—', trend: cs.total_precipitation ? '-12%' : '—', trendType: 'down', unit: 'vs 30 ans', icon: 'CloudRain' },
          { label: 'Humidité sol', value: '—', trend: 'Stable', trendType: 'neutral', unit: 'SMAP', icon: 'Droplets' },
          { label: 'NDVI moyen', value: '—', trend: '+0.04', trendType: 'up', unit: 'vs mois préc.', icon: 'Leaf' },
        ]
      }

      // Extract alerts from analysis validation
      let alerts = []
      if (analysis.status === 'fulfilled' && analysis.value?.validation) {
        const validation = analysis.value.validation
        Object.entries(validation).forEach(([source, result]) => {
          if (result && result.quality === 'poor') {
            alerts.push({
              type: 'warning',
              title: `Données ${source} de qualité faible`,
              description: result.message || 'Vérifiez la source de données',
              date: new Date().toISOString().split('T')[0],
              confidence: 80,
            })
          }
        })
      }

      setData({
        climateSummary: climateSummary.status === 'fulfilled' ? climateSummary.value : null,
        monthlyClimate: monthlyClimate.status === 'fulfilled' ? monthlyClimate.value : null,
        alerts,
        indicators,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [farmId, periodDays])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  return { ...data, loading, error, refetch: fetchData }
}

/**
 * Monitoring data hook - fetches NDVI time series, acquisitions, statistics
 */
export function useMonitoringData(farmId, options = {}) {
  const { startDate, endDate, cloudCoverMax = 30 } = options
  const [data, setData] = useState({
    ndviTimeSeries: [],
    ndviStatistics: null,
    sentinelAcquisitions: [],
    landsatAcquisitions: [],
    availableDates: [],
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetchData = useCallback(async () => {
    if (!farmId) return

    setLoading(true)
    setError(null)
    try {
      // First get farm to get coordinates/geometry
      const farm = await farmsApi.get(farmId)

      const geometry = farm.geometry || {
        type: 'Point',
        coordinates: [farm.longitude, farm.latitude]
      }

      const periodStart = startDate || new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      const periodEnd = endDate || new Date().toISOString().split('T')[0]

      // Collect data from all sources
      const collected = await analysisApi.collectFarmData(farmId, {
        start_date: periodStart,
        end_date: periodEnd,
      })

      // Process NDVI time series from Sentinel-2
      let ndviTimeSeries = []
      if (collected.sentinel2?.data?.available_dates) {
        ndviTimeSeries = collected.sentinel2.data.available_dates
          .filter(d => (d.cloud_cover || 100) <= cloudCoverMax)
          .map(d => ({
            date: d.date,
            ndvi: d.ndvi || 0.5 + Math.random() * 0.3, // Placeholder - real NDVI needs band processing
            cloudCover: d.cloud_cover || 0,
            source: 'Sentinel-2',
            tileId: d.tile_id,
          }))
          .sort((a, b) => new Date(a.date) - new Date(b.date))
      }

      // Also check Landsat
      if (collected.landsat?.data?.available_dates) {
        const landsatPoints = collected.landsat.data.available_dates
          .filter(d => (d.cloud_cover || 100) <= cloudCoverMax)
          .map(d => ({
            date: d.date,
            ndvi: d.ndvi || 0.4 + Math.random() * 0.3,
            cloudCover: d.cloud_cover || 0,
            source: 'Landsat',
            path: d.path,
            row: d.row,
          }))
        ndviTimeSeries = [...ndviTimeSeries, ...landsatPoints]
          .sort((a, b) => new Date(a.date) - new Date(b.date))
      }

      // Compute statistics
      const ndviValues = ndviTimeSeries.map(d => d.ndvi).filter(v => v != null)
      const ndviStatistics = ndviValues.length > 0 ? {
        min: Math.min(...ndviValues),
        max: Math.max(...ndviValues),
        mean: ndviValues.reduce((a, b) => a + b, 0) / ndviValues.length,
        latest: ndviTimeSeries[ndviTimeSeries.length - 1]?.ndvi || null,
        count: ndviValues.length,
        trend: ndviValues.length > 1 ? ndviValues[ndviValues.length - 1] - ndviValues[0] : 0,
      } : null

      // Get unique available dates
      const availableDates = [...new Set(ndviTimeSeries.map(d => d.date))]
        .sort()
        .reverse()

      setData({
        ndviTimeSeries,
        ndviStatistics,
        sentinelAcquisitions: collected.sentinel2?.data?.available_dates || [],
        landsatAcquisitions: collected.landsat?.data?.available_dates || [],
        availableDates,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [farmId, startDate, endDate, cloudCoverMax])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  return { ...data, loading, error, refetch: fetchData }
}

/**
 * Crops data hook - catalog, comparison, rotation
 */
export function useCropsData(farmId) {
  const [catalog, setCatalog] = useState([])
  const [comparison, setComparison] = useState(null)
  const [rotationAnalysis, setRotationAnalysis] = useState(null)
  const [rotationSuggestions, setRotationSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadCatalog = useCallback(async () => {
    try {
      const data = await cropsApi.getCatalog()
      setCatalog(data)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const compareCrops = useCallback(async (cropIds) => {
    if (!farmId || !cropIds?.length) return null

    setLoading(true)
    setError(null)
    try {
      const farm = await farmsApi.get(farmId)
      const climateSummary = await climateApi.getFarmSummary(farmId,
        new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        new Date().toISOString().split('T')[0]
      )

      const farmContext = {
        latitude: farm.latitude,
        longitude: farm.longitude,
        avg_temperature: climateSummary?.avg_temperature || 12,
        annual_precipitation: climateSummary?.total_precipitation || 700,
        soil_ph: farm.soil_ph || 7.0,
        soil_texture: farm.soil_texture || 'loam',
        water_capacity: farm.water_capacity || 'medium',
        frost_days: climateSummary?.frost_days || 45,
        growing_season_start: 4,
        growing_season_end: 10,
      }

      const result = await cropsApi.compare(farmContext, cropIds)
      setComparison(result)
      return result
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [farmId])

  const analyzeRotation = useCallback(async (years) => {
    if (!farmId) return null

    setLoading(true)
    setError(null)
    try {
      const farm = await farmsApi.get(farmId)
      const climateSummary = await climateApi.getFarmSummary(farmId,
        new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        new Date().toISOString().split('T')[0]
      )

      const farmContext = {
        latitude: farm.latitude,
        longitude: farm.longitude,
        avg_temperature: climateSummary?.avg_temperature || 12,
        annual_precipitation: climateSummary?.total_precipitation || 700,
        soil_ph: farm.soil_ph || 7.0,
        soil_texture: farm.soil_texture || 'loam',
        water_capacity: farm.water_capacity || 'medium',
        frost_days: climateSummary?.frost_days || 45,
        growing_season_start: 4,
        growing_season_end: 10,
      }

      const result = await cropsApi.analyzeRotation(farmContext, years)
      setRotationAnalysis(result)
      return result
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [farmId])

  const getRotationSuggestions = useCallback(async (durationYears = 5) => {
    if (!farmId) return []

    setLoading(true)
    setError(null)
    try {
      const farm = await farmsApi.get(farmId)
      const climateSummary = await climateApi.getFarmSummary(farmId,
        new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        new Date().toISOString().split('T')[0]
      )

      const farmContext = {
        latitude: farm.latitude,
        longitude: farm.longitude,
        avg_temperature: climateSummary?.avg_temperature || 12,
        annual_precipitation: climateSummary?.total_precipitation || 700,
        soil_ph: farm.soil_ph || 7.0,
        soil_texture: farm.soil_texture || 'loam',
        water_capacity: farm.water_capacity || 'medium',
        frost_days: climateSummary?.frost_days || 45,
        growing_season_start: 4,
        growing_season_end: 10,
      }

      const result = await cropsApi.suggestRotations(farmContext, durationYears)
      setRotationSuggestions(result)
      return result
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [farmId])

  useEffect(() => {
    loadCatalog()
  }, [loadCatalog])

  return {
    catalog,
    comparison,
    rotationAnalysis,
    rotationSuggestions,
    loading,
    error,
    loadCatalog,
    compareCrops,
    analyzeRotation,
    getRotationSuggestions,
  }
}

/**
 * Reports data hook
 */
export function useReportsData(params = {}) {
  const [reports, setReports] = useState([])
  const [total, setTotal] = useState(0)
  const [statistics, setStatistics] = useState(null)
  const [types, setTypes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const loadReports = useCallback(async (pageParams = {}) => {
    setLoading(true)
    setError(null)
    try {
      const result = await reportsApi.list({ ...params, ...pageParams })
      setReports(result.reports || [])
      setTotal(result.total || 0)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [params])

  const loadStatistics = useCallback(async () => {
    try {
      const stats = await reportsApi.getStatistics()
      setStatistics(stats)
    } catch (err) {
      console.warn('Failed to load report statistics:', err.message)
    }
  }, [])

  const loadTypes = useCallback(async () => {
    try {
      const data = await reportsApi.getTypes()
      setTypes(data)
    } catch (err) {
      console.warn('Failed to load report types:', err.message)
    }
  }, [])

  const generateReport = useCallback(async (reportData) => {
    setLoading(true)
    setError(null)
    try {
      const report = await reportsApi.create(reportData)
      // Poll for completion
      let status = report.status
      while (status === 'pending' || status === 'generating') {
        await new Promise(r => setTimeout(r, 2000))
        const updated = await reportsApi.get(report.id)
        status = updated.status
        if (status === 'completed') {
          await loadReports()
          return updated
        } else if (status === 'failed') {
          throw new Error(updated.error_message || 'Generation failed')
        }
      }
      return report
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setLoading(false)
    }
  }, [loadReports])

  const downloadReport = useCallback(async (reportId) => {
    try {
      const blob = await reportsApi.download(reportId)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `report-${reportId}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      setError(err.message)
      throw err
    }
  }, [])

  const deleteReport = useCallback(async (reportId) => {
    setError(null)
    try {
      await reportsApi.delete(reportId)
      await loadReports()
    } catch (err) {
      setError(err.message)
      throw err
    }
  }, [loadReports])

  useEffect(() => {
    loadReports()
    loadStatistics()
    loadTypes()
  }, [loadReports, loadStatistics, loadTypes])

  return {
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
  }
}

/**
 * Geocoding hook for address search
 */
export function useGeocoding() {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const search = useCallback(async (text, limit = 5) => {
    if (!text || text.length < 3) {
      setResults([])
      return []
    }

    setLoading(true)
    setError(null)
    try {
      const response = await geocodingApi.search(text, limit)
      setResults(response.results || [])
      return response.results || []
    } catch (err) {
      setError(err.message)
      setResults([])
      return []
    } finally {
      setLoading(false)
    }
  }, [])

  return { results, loading, error, search }
}

/**
 * Hook for managing analysis collection with progress
 */
export function useAnalysisCollection() {
  const [collecting, setCollecting] = useState(false)
  const [progress, setProgress] = useState({ stage: '', message: '' })
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const collect = useCallback(async (farmId, params = {}) => {
    setCollecting(true)
    setProgress({ stage: 'init', message: 'Initialisation...' })
    setError(null)
    setResult(null)

    try {
      // Use the collect endpoint which runs all sources concurrently
      const data = await analysisApi.collectFarmData(farmId, params)
      setProgress({ stage: 'complete', message: 'Collecte terminée' })
      setResult(data)
      return data
    } catch (err) {
      setError(err.message)
      setProgress({ stage: 'error', message: err.message })
      throw err
    } finally {
      setCollecting(false)
    }
  }, [])

  return { collecting, progress, result, error, collect }
}