import { StatusCodes } from 'http-status-codes'
import { GET_CLIENT } from '~/config/mongodb'
import { driverModel } from '~/models/driverModel'
import { tireModel } from '~/models/tireModel'
import ApiError from '~/utils/ApiError'
import { formatDocument, formatDocuments } from '~/utils/formatters'
import { buildPaginationResult, parsePaginationQuery } from '~/utils/pagination'
import { buildSearchFilter } from '~/utils/search'

const plateOf = (value) => String(value || '').trim().toUpperCase()

const getList = async (query = {}) => {
  const { page, limit, skip } = parsePaginationQuery(query)
  const filter = { _destroy: false }
  const search = buildSearchFilter(['name', 'phone', 'plate', 'mooc'], query.q || '')
  if (search) Object.assign(filter, search)

  const result = await driverModel.findMany(filter, { limit, skip, sort: { name: 1 } })
  return buildPaginationResult({
    items: formatDocuments(result.items),
    total: result.total,
    limit,
    skip
  }, page)
}

const createNew = async (payload) => {
  const created = await driverModel.createNew({
    name: payload.name,
    phone: payload.phone || '',
    plate: payload.plate || '',
    mooc: payload.mooc || '',
    note: payload.note || ''
  })
  const driver = await driverModel.findOneById(created.insertedId)
  return formatDocument(driver)
}

const kindLabel = (kind) => (kind === 'dau' ? 'đầu' : 'mooc')

const assertPlateFree = (kind, nextPlate, driverId, others) => {
  const plate = plateOf(nextPlate)
  if (!plate) return
  const taken = others.find((driver) => {
    if (String(driver._id) === String(driverId)) return false
    const field = kind === 'dau' ? driver.plate : driver.mooc
    return plateOf(field) === plate
  })
  if (taken) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      `Biển ${kindLabel(kind)} ${plate} đang của ${taken.name}`
    )
  }
}

const followTires = async (kind, fromPlate, toPlate, session) => {
  const from = plateOf(fromPlate)
  const to = plateOf(toPlate)
  const sitting = from ? await tireModel.findOnVehicle(kind, fromPlate, session) : []
  const label = kindLabel(kind)

  if (!from && !to) return
  if (from === to) {
    if (to && sitting.some((tire) => plateOf(tire.place?.plate) !== to || tire.place?.plate !== to)) {
      await tireModel.renamePlate(kind, fromPlate, to, session)
    }
    return
  }

  if (!to && sitting.length) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      `Tháo hết lốp khỏi ${label} ${from} trước khi xóa biển`
    )
  }
  if (!from || !to) return

  const dest = await tireModel.findOnVehicle(kind, toPlate, session)
  const moving = new Set(sitting.map((tire) => String(tire._id)))
  const blocker = dest.find((tire) => !moving.has(String(tire._id)))
  if (blocker) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      `Biển ${to} đã có lốp ${blocker.serial}. Chuyển lốp đó trước.`
    )
  }
  if (!sitting.length) return
  await tireModel.renamePlate(kind, fromPlate, to, session)
}

const update = async (id, payload) => {
  const current = await driverModel.findOneById(id)
  if (!current) throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy lái xe')

  const nextPlate = payload.plate !== undefined ? payload.plate : current.plate
  const nextMooc = payload.mooc !== undefined ? payload.mooc : current.mooc
  const plateChanged = plateOf(current.plate) !== plateOf(nextPlate) || String(current.plate || '').trim() !== String(nextPlate || '').trim()
  const moocChanged = plateOf(current.mooc) !== plateOf(nextMooc) || String(current.mooc || '').trim() !== String(nextMooc || '').trim()

  if (plateChanged || moocChanged) {
    const others = await driverModel.findMany({ _destroy: false }, { limit: 500, skip: 0 })
    if (plateChanged) assertPlateFree('dau', nextPlate, id, others.items)
    if (moocChanged) assertPlateFree('mooc', nextMooc, id, others.items)
  }

  const session = GET_CLIENT().startSession()
  let updated = null
  try {
    await session.withTransaction(async () => {
      if (plateChanged) await followTires('dau', current.plate, nextPlate, session)
      if (moocChanged) await followTires('mooc', current.mooc, nextMooc, session)
      updated = await driverModel.update(id, payload, session)
    })
  } finally {
    await session.endSession()
  }

  if (!updated) throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy lái xe')
  return formatDocument(updated)
}

const deleteOne = async (id) => {
  const current = await driverModel.findOneById(id)
  if (!current) throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy lái xe')
  await driverModel.softDelete(id)
  return { id }
}

export const driverService = {
  getList,
  createNew,
  update,
  deleteOne
}
