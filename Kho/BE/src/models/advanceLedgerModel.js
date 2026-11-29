import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const ADVANCE_LEDGER_COLLECTION_NAME = 'advanceLedger'

const ENTRY_SCHEMA = Joi.object({
  type: Joi.string().valid('ung', 'chi').required(),
  amount: Joi.number().integer().min(1).max(999_999_999_999).required(),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  content: Joi.string().trim().min(1).max(300).required(),
  createdBy: Joi.string().trim().allow('').max(80).default(''),
  createdAt: Joi.date().default(() => new Date()),
  updatedAt: Joi.date().default(() => new Date())
})

const createNew = async (data) => {
  const validData = await ENTRY_SCHEMA.validateAsync(data, { abortEarly: false })
  return await GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME).insertOne(validData)
}

const findOneById = async (id) => {
  return await GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME).findOne({ _id: new ObjectId(id) })
}

const findMany = async (query = {}, options = {}) => {
  const { limit = 50, skip = 0, sort = { date: -1, createdAt: -1 } } = options
  const collection = GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME)
  const items = await collection.find(query).sort(sort).skip(skip).limit(limit).toArray()
  const total = await collection.countDocuments(query)
  return { items, total, limit, skip }
}

const unwrapFindOneAndUpdate = (result) => {
  if (result == null) return null
  if (Object.prototype.hasOwnProperty.call(result, 'value') && !Object.prototype.hasOwnProperty.call(result, '_id')) {
    return result.value ?? null
  }
  return result
}

const updateById = async (id, fields) => {
  const result = await GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME).findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...fields, updatedAt: new Date() } },
    { returnDocument: 'after' }
  )
  return unwrapFindOneAndUpdate(result)
}

const deleteById = async (id) => {
  return await GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME).deleteOne({ _id: new ObjectId(id) })
}

const totals = async () => {
  const rows = await GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME).aggregate([
    {
      $group: {
        _id: '$type',
        total: { $sum: '$amount' }
      }
    }
  ]).toArray()
  const byType = Object.fromEntries(rows.map((row) => [row._id, row.total]))
  const received = Number(byType.ung || 0)
  const spent = Number(byType.chi || 0)
  return { received, spent, balance: received - spent }
}

const ensureIndexes = async () => {
  const collection = GET_DB().collection(ADVANCE_LEDGER_COLLECTION_NAME)
  await collection.createIndex({ date: -1, createdAt: -1 })
  await collection.createIndex({ type: 1, date: -1 })
}

export const advanceLedgerModel = {
  ADVANCE_LEDGER_COLLECTION_NAME,
  createNew,
  findOneById,
  findMany,
  updateById,
  deleteById,
  totals,
  ensureIndexes
}
