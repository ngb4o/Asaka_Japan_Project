import { StatusCodes } from 'http-status-codes'
import { advanceLedgerService } from '~/services/advanceLedgerService'

const actorName = (user) => String(user?.name || user?.username || '').trim()

const getList = async (req, res, next) => {
  try {
    const result = await advanceLedgerService.getList(req.query)
    res.status(StatusCodes.OK).json({ message: 'Lấy sổ ứng tiền thành công!', data: result })
  } catch (error) {
    next(error)
  }
}

const create = async (req, res, next) => {
  try {
    const result = await advanceLedgerService.createNew(req.body, actorName(req.user))
    const verb = req.body.type === 'chi' ? 'chi / hoàn ứng' : 'ứng tiền'
    res.status(StatusCodes.CREATED).json({ message: `Đã ghi ${verb}!`, data: result })
  } catch (error) {
    next(error)
  }
}

const update = async (req, res, next) => {
  try {
    const result = await advanceLedgerService.update(req.params.id, req.body)
    res.status(StatusCodes.OK).json({ message: 'Đã sửa dòng sổ!', data: result })
  } catch (error) {
    next(error)
  }
}

const remove = async (req, res, next) => {
  try {
    const result = await advanceLedgerService.remove(req.params.id)
    res.status(StatusCodes.OK).json({ message: 'Đã xóa dòng sổ!', data: result })
  } catch (error) {
    next(error)
  }
}

export const advanceLedgerController = {
  getList,
  create,
  update,
  remove
}
