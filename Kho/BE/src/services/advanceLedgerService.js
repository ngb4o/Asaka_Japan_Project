import { StatusCodes } from 'http-status-codes'
import { advanceLedgerModel } from '~/models/advanceLedgerModel'
import ApiError from '~/utils/ApiError'
import { formatDocument } from '~/utils/formatters'
import { buildPaginationResult, parsePaginationQuery } from '~/utils/pagination'
import { buildSearchFilter } from '~/utils/search'

const formatEntry = (doc) => formatDocument(doc)

const getList = async (query = {}) => {
  const { page, limit, skip } = parsePaginationQuery(query)
  const filter = {}
  if (query.type === 'ung' || query.type === 'chi') filter.type = query.type
  const search = buildSearchFilter(['content', 'createdBy'], query.q || '')
  if (search) Object.assign(filter, search)

  const [result, totals] = await Promise.all([
    advanceLedgerModel.findMany(filter, { limit, skip, sort: { date: -1, createdAt: -1 } }),
    advanceLedgerModel.totals()
  ])

  return {
    ...buildPaginationResult({
      items: result.items.map(formatEntry),
      total: result.total,
      limit,
      skip
    }, page),
    ...totals
  }
}

const createNew = async (payload, actor) => {
  const created = await advanceLedgerModel.createNew({
    type: payload.type,
    amount: payload.amount,
    date: payload.date,
    content: String(payload.content || '').trim(),
    createdBy: actor || ''
  })
  const entry = await advanceLedgerModel.findOneById(created.insertedId)
  const totals = await advanceLedgerModel.totals()
  return { entry: formatEntry(entry), ...totals }
}

const update = async (id, payload) => {
  const current = await advanceLedgerModel.findOneById(id)
  if (!current) throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy dòng sổ')
  const updated = await advanceLedgerModel.updateById(id, {
    type: payload.type,
    amount: payload.amount,
    date: payload.date,
    content: String(payload.content || '').trim()
  })
  if (!updated) throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy dòng sổ')
  const totals = await advanceLedgerModel.totals()
  return { entry: formatEntry(updated), ...totals }
}

const remove = async (id) => {
  const current = await advanceLedgerModel.findOneById(id)
  if (!current) throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy dòng sổ')
  await advanceLedgerModel.deleteById(id)
  const totals = await advanceLedgerModel.totals()
  return { id, ...totals }
}

export const advanceLedgerService = {
  getList,
  createNew,
  update,
  remove
}
