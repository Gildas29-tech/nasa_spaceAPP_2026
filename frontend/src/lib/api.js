const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

/**
 * Core fetch wrapper with error handling
 */
export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    let detail = `Erreur HTTP ${response.status}`
    try {
      const body = await response.json()
      detail = body.detail || detail
    } catch {
      // Keep the HTTP status when the server does not return JSON.
    }
    throw new Error(detail)
  }

  if (response.status === 204) return null
  return response.json()
}

/**
 * Climate API
 */
export const climateApi = {
  /**
   * Fetch climate summary for a location
   * @param {number} latitude
   * @param {number} longitude
   * @param {number} days - Number of days (default 365)
   * @returns {Promise<ClimateSummary>}
   */
  async getSummary(latitude, longitude, days = 365) {
    return apiRequest(`/api/climate/summary?latitude=${latitude}&longitude=${longitude}&days=${days}`)
  },

  /**
   * Fetch monthly climate data for a year
   * @param {number} latitude
   * @param {number} longitude
   * @param {number} year
   * @returns {Promise<ClimateSummary[]>}
   */
  async getMonthly(latitude, longitude, year) {
    return apiRequest(`/api/climate/monthly?latitude=${latitude}&longitude=${longitude}&year=${year}`)
  },

  /**
   * Fetch raw climate data from NASA POWER
   * @param {Object} params - { latitude, longitude, start_date, end_date, parameters }
   * @returns {Promise<ClimateResponse>}
   */
  async fetchData(params) {
    return apiRequest('/api/climate/fetch', {
      method: 'POST',
      body: JSON.stringify(params),
    })
  },

  /**
   * Get farm climate data from database
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, limit }
   * @returns {Promise<FarmClimateDataResponse>}
   */
  async getFarmData(farmId, params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/climate/farm/${farmId}${query ? `?${query}` : ''}`)
  },

  /**
   * Get latest climate data for a farm
   * @param {string} farmId
   * @param {number} days
   * @returns {Promise<FarmClimateDataPoint[]>}
   */
  async getLatest(farmId, days = 30) {
    return apiRequest(`/api/climate/farm/${farmId}/latest?days=${days}`)
  },

  /**
   * Get climate summary for a farm over a period
   * @param {string} farmId
   * @param {string} startDate - ISO date
   * @param {string} endDate - ISO date
   * @returns {Promise<FarmClimateSummaryResponse>}
   */
  async getFarmSummary(farmId, startDate, endDate) {
    return apiRequest(`/api/climate/farm/${farmId}/summary?start_date=${startDate}&end_date=${endDate}`)
  },

  /**
   * Get soil moisture data for a farm
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, limit }
   * @returns {Promise<Array>}
   */
  async getSoilMoisture(farmId, params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/climate/farm/${farmId}/soil-moisture${query ? `?${query}` : ''}`)
  },

  /**
   * Get precipitation data for a farm
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, limit }
   * @returns {Promise<Array>}
   */
  async getPrecipitation(farmId, params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/climate/farm/${farmId}/precipitation${query ? `?${query}` : ''}`)
  },

  /**
   * Get daily precipitation sums for a farm
   * @param {string} farmId
   * @param {string} startDate
   * @param {string} endDate
   * @returns {Promise<Array>}
   */
  async getDailyPrecipitationSum(farmId, startDate, endDate) {
    return apiRequest(`/api/climate/farm/${farmId}/precipitation/daily-sum?start_date=${startDate}&end_date=${endDate}`)
  },
}

/**
 * Vegetation API
 */
export const vegetationApi = {
  /**
   * Get NDVI time series for a farm
   * @param {string} farmId
   * @param {Array} observations - Array of { date, value, quality, metadata }
   * @returns {Promise<NDVITimeSeriesResponse>}
   */
  async getNDVITimeSeries(farmId, observations) {
    return apiRequest('/api/analysis/ndvi-time-series', {
      method: 'POST',
      body: JSON.stringify({ farm_id: farmId, observations }),
    })
  },

  /**
   * Analyze phenology from NDVI observations
   * @param {string} farmId
   * @param {Array} observations
   * @returns {Promise<PhenologyResponse>}
   */
  async analyzePhenology(farmId, observations) {
    return apiRequest('/api/analysis/ndvi/phenology', {
      method: 'POST',
      body: JSON.stringify({ farm_id: farmId, observations }),
    })
  },

  /**
   * Calculate vegetation indices from band values
   * @param {Object} bands - { nir, red, blue?, green?, swir? }
   * @returns {Promise<VegetationIndicesResponse>}
   */
  async calculateIndices(bands) {
    const params = new URLSearchParams()
    Object.entries(bands).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, value)
    })
    return apiRequest(`/api/analysis/vegetation-indices?${params}`)
  },

  /**
   * Get Sentinel-2 acquisitions for a farm
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, max_cloud_cover }
   * @returns {Promise<SentinelSearchResult>}
   */
  async getSentinelAcquisitions(farmId, params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/vegetation/farm/${farmId}/sentinel2${query ? `?${query}` : ''}`)
  },

  /**
   * Get Landsat acquisitions for a farm
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, max_cloud_cover }
   * @returns {Promise<LandsatSearchResult>}
   */
  async getLandsatAcquisitions(farmId, params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/vegetation/farm/${farmId}/landsat${query ? `?${query}` : ''}`)
  },
}

/**
 * Crops API
 */
export const cropsApi = {
  /**
   * Get crop catalog
   * @returns {Promise<Array<CropCatalogItem>>}
   */
  async getCatalog() {
    return apiRequest('/api/crops/catalog')
  },

  /**
   * Get crop details
   * @param {string} cropId
   * @returns {Promise<CropDetails>}
   */
  async getDetails(cropId) {
    return apiRequest(`/api/crops/${cropId}`)
  },

  /**
   * Compare crops for a farm context
   * @param {Object} farmContext - { latitude, longitude, avg_temperature, annual_precipitation, soil_ph, soil_texture, water_capacity, frost_days, growing_season_start, growing_season_end }
   * @param {string[]} cropIds
   * @returns {Promise<Array<CropSuitability>>}
   */
  async compare(farmContext, cropIds) {
    return apiRequest('/api/crops/compare', {
      method: 'POST',
      body: JSON.stringify({ farm_context: farmContext, crop_ids: cropIds }),
    })
  },

  /**
   * Analyze a crop rotation plan
   * @param {Object} farmContext
   * @param {Array} years - Array of { year, crop_id }
   * @returns {Promise<RotationAnalysis>}
   */
  async analyzeRotation(farmContext, years) {
    return apiRequest('/api/crops/rotation/analyze', {
      method: 'POST',
      body: JSON.stringify({ farm_context: farmContext, years }),
    })
  },

  /**
   * Get suggested rotations for a farm
   * @param {Object} farmContext
   * @param {number} durationYears
   * @param {boolean} includeLegume
   * @returns {Promise<Array<RotationSuggestion>>}
   */
  async suggestRotations(farmContext, durationYears = 5, includeLegume = true) {
    return apiRequest(`/api/crops/rotation/suggest?duration_years=${durationYears}&include_legume=${includeLegume}`, {
      method: 'POST',
      body: JSON.stringify(farmContext),
    })
  },
}

/**
 * Reports API
 */
export const reportsApi = {
  /**
   * List reports with filters
   * @param {Object} params - { farm_id, type, status, skip, limit }
   * @returns {Promise<ReportListResponse>}
   */
  async list(params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/reports${query ? `?${query}` : ''}`)
  },

  /**
   * Get report details
   * @param {string} reportId
   * @returns {Promise<ReportResponse>}
   */
  async get(reportId) {
    return apiRequest(`/api/reports/${reportId}`)
  },

  /**
   * Create a new report generation job
   * @param {Object} report - { farm_id, title, type, period_start, period_end, sections, parcel_id, template_used }
   * @returns {Promise<ReportResponse>}
   */
  async create(report) {
    return apiRequest('/api/reports', {
      method: 'POST',
      body: JSON.stringify(report),
    })
  },

  /**
   * Download generated report PDF
   * @param {string} reportId
   * @returns {Promise<Blob>}
   */
  async download(reportId) {
    const response = await fetch(`${API_BASE_URL}/api/reports/${reportId}/download`)
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: `Erreur HTTP ${response.status}` }))
      throw new Error(error.detail)
    }
    return response.blob()
  },

  /**
   * Delete a report
   * @param {string} reportId
   * @returns {Promise<void>}
   */
  async delete(reportId) {
    return apiRequest(`/api/reports/${reportId}`, { method: 'DELETE' })
  },

  /**
   * Get available report types
   * @returns {Promise<Array<ReportType>>}
   */
  async getTypes() {
    return apiRequest('/api/reports/types/list')
  },

  /**
   * Generate a preview of the report structure
   * @param {Object} report - Same as create
   * @returns {Promise<ReportPreview>}
   */
  async preview(report) {
    return apiRequest('/api/reports/preview', {
      method: 'POST',
      body: JSON.stringify(report),
    })
  },

  /**
   * Get report statistics for current user
   * @returns {Promise<ReportStatistics>}
   */
  async getStatistics() {
    return apiRequest('/api/reports/statistics')
  },

  /**
   * Get recent reports for current user
   * @param {number} limit
   * @returns {Promise<Array<ReportResponse>>}
   */
  async getRecent(limit = 5) {
    return apiRequest(`/api/reports/recent?limit=${limit}`)
  },

  /**
   * Generate a share token for a report
   * @param {string} reportId
   * @param {number} expiresDays
   * @returns {Promise<ShareResponse>}
   */
  async share(reportId, expiresDays = 30) {
    return apiRequest(`/api/reports/${reportId}/share?expires_days=${expiresDays}`, { method: 'POST' })
  },

  /**
   * Revoke share token for a report
   * @param {string} reportId
   * @returns {Promise<void>}
   */
  async revokeShare(reportId) {
    return apiRequest(`/api/reports/${reportId}/share`, { method: 'DELETE' })
  },

  /**
   * Get shared report by token (no auth required)
   * @param {string} shareToken
   * @returns {Promise<ReportResponse>}
   */
  async getShared(shareToken) {
    return apiRequest(`/api/reports/shared/${shareToken}`)
  },
}

/**
 * Analysis API
 */
export const analysisApi = {
  /**
   * Collect data from all sources for a farm
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, include_sources, force_refresh }
   * @returns {Promise<FarmAnalysisData>}
   */
  async collectFarmData(farmId, params = {}) {
    return apiRequest(`/api/analysis/farm/${farmId}/collect`, {
      method: 'POST',
      body: JSON.stringify({ farm_id: farmId, ...params }),
    })
  },

  /**
   * Validate collected farm data quality
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, include_sources }
   * @returns {Promise<ValidationResponse>}
   */
  async validateFarmData(farmId, params = {}) {
    return apiRequest(`/api/analysis/farm/${farmId}/validate`, {
      method: 'POST',
      body: JSON.stringify({ farm_id: farmId, ...params }),
    })
  },

  /**
   * Run complete farm analysis combining all services
   * @param {string} farmId
   * @param {Object} params - { start_date, end_date, include_sources, force_refresh }
   * @returns {Promise<CompleteAnalysisResponse>}
   */
  async completeAnalysis(farmId, params = {}) {
    return apiRequest(`/api/analysis/farm/${farmId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ farm_id: farmId, ...params }),
    })
  },

  /**
   * Assess crop suitability
   * @param {Object} request - { latitude, longitude, crops?, climate_data?, soil_data?, gaez_data? }
   * @returns {Promise<Array<CropSuitability>>}
   */
  async assessCropSuitability(request) {
    return apiRequest('/api/analysis/crop-suitability', {
      method: 'POST',
      body: JSON.stringify(request),
    })
  },

  /**
   * Calculate water balance for a crop
   * @param {Object} request - { crop, latitude, longitude, start_date, end_date, soil_data?, irrigation_schedule? }
   * @returns {Promise<WaterBalanceResponse>}
   */
  async calculateWaterBalance(request) {
    return apiRequest('/api/analysis/water-balance', {
      method: 'POST',
      body: JSON.stringify(request),
    })
  },

  /**
   * Assess agricultural risks for a crop
   * @param {Object} request - { crop, latitude, longitude, climate_data?, soil_data?, ndvi_data? }
   * @returns {Promise<Array<RiskAssessment>>}
   */
  async assessRisks(request) {
    return apiRequest('/api/analysis/risk-assessment', {
      method: 'POST',
      body: JSON.stringify(request),
    })
  },

  /**
   * Estimate yield gap for a crop
   * @param {Object} request - { crop, latitude, longitude, climate_data?, soil_data?, management_level }
   * @returns {Promise<YieldGapResponse>}
   */
  async estimateYieldGap(request) {
    return apiRequest('/api/analysis/yield-gap', {
      method: 'POST',
      body: JSON.stringify(request),
    })
  },
}

/**
 * Farms API
 */
export const farmsApi = {
  /**
   * List farms with pagination and filters
   * @param {Object} params - { skip, limit, search, status }
   * @returns {Promise<FarmListResponse>}
   */
  async list(params = {}) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/farms${query ? `?${query}` : ''}`)
  },

  /**
   * Create a new farm
   * @param {Object} farm - { name, region, country, latitude, longitude, area_hectares, crop_type?, soil_type?, ... }
   * @returns {Promise<FarmResponse>}
   */
  async create(farm) {
    return apiRequest('/api/farms', {
      method: 'POST',
      body: JSON.stringify(farm),
    })
  },

  /**
   * Get farm by ID
   * @param {string} farmId
   * @returns {Promise<FarmResponse>}
   */
  async get(farmId) {
    return apiRequest(`/api/farms/${farmId}`)
  },

  /**
   * Update farm
   * @param {string} farmId
   * @param {Object} updates
   * @returns {Promise<FarmResponse>}
   */
  async update(farmId, updates) {
    return apiRequest(`/api/farms/${farmId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    })
  },

  /**
   * Delete farm
   * @param {string} farmId
   * @returns {Promise<void>}
   */
  async delete(farmId) {
    return apiRequest(`/api/farms/${farmId}`, { method: 'DELETE' })
  },

  /**
   * Get farm with parcels
   * @param {string} farmId
   * @returns {Promise<FarmWithParcelsResponse>}
   */
  async getWithParcels(farmId) {
    return apiRequest(`/api/farms/${farmId}/with-parcels`)
  },

  /**
   * Get farm statistics
   * @param {string} farmId
   * @returns {Promise<FarmStatistics>}
   */
  async getStatistics(farmId) {
    return apiRequest(`/api/farms/${farmId}/statistics`)
  },

  /**
   * List parcels for a farm
   * @param {string} farmId
   * @returns {Promise<Array<ParcelResponse>>}
   */
  async getParcels(farmId) {
    return apiRequest(`/api/farms/${farmId}/parcels`)
  },

  /**
   * Create a parcel for a farm
   * @param {string} farmId
   * @param {Object} parcel
   * @returns {Promise<ParcelResponse>}
   */
  async createParcel(farmId, parcel) {
    return apiRequest(`/api/farms/${farmId}/parcels`, {
      method: 'POST',
      body: JSON.stringify(parcel),
    })
  },

  /**
   * Get parcel by ID
   * @param {string} farmId
   * @param {string} parcelId
   * @returns {Promise<ParcelResponse>}
   */
  async getParcel(farmId, parcelId) {
    return apiRequest(`/api/farms/${farmId}/parcels/${parcelId}`)
  },

  /**
   * Update parcel
   * @param {string} farmId
   * @param {string} parcelId
   * @param {Object} updates
   * @returns {Promise<ParcelResponse>}
   */
  async updateParcel(farmId, parcelId, updates) {
    return apiRequest(`/api/farms/${farmId}/parcels/${parcelId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    })
  },

  /**
   * Delete parcel
   * @param {string} farmId
   * @param {string} parcelId
   * @returns {Promise<void>}
   */
  async deleteParcel(farmId, parcelId) {
    return apiRequest(`/api/farms/${farmId}/parcels/${parcelId}`, { method: 'DELETE' })
  },

  /**
   * Find farms near a point
   * @param {Object} params - { latitude, longitude, radius_km, limit }
   * @returns {Promise<NearbyFarmsResponse>}
   */
  async findNearby(params) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/farms/nearby?${query}`)
  },

  /**
   * Find farms in bounding box
   * @param {Object} params - { min_lon, min_lat, max_lon, max_lat }
   * @returns {Promise<BboxFarmsResponse>}
   */
  async findInBbox(params) {
    const query = new URLSearchParams(params).toString()
    return apiRequest(`/api/farms/in-bbox?${query}`)
  },
}

/**
 * Geocoding API
 */
export const geocodingApi = {
  /**
   * Search for addresses
   * @param {string} text
   * @param {number} limit
   * @returns {Promise<GeocodeSearchResponse>}
   */
  async search(text, limit = 5) {
    const query = new URLSearchParams({ text, limit: String(limit) }).toString()
    return apiRequest(`/api/geocoding/search?${query}`)
  },
}

/**
 * Health API
 */
export const healthApi = {
  /**
   * Check API health
   * @returns {Promise<HealthResponse>}
   */
  async check() {
    return apiRequest('/api/health')
  },

  /**
   * Check API health with dependencies
   * @returns {Promise<HealthResponse>}
   */
  async checkDetailed() {
    return apiRequest('/api/health/detailed')
  },
}