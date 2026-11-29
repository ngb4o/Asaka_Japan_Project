import Joi from 'joi'
import { StatusCodes } from 'http-status-codes'
import ApiError from '~/utils/ApiError'
import { OBJECT_ID_RULE, OBJECT_ID_RULE_MESSAGE } from '~/utils/validators'
import { validateRequest } from '~/validations/validateRequest'

const saveSchema = Joi.object({
  type: Joi.string().valid('ung', 'chi').required().messages({
    'any.only': 'Chọn ứng tiền hoặc chi hoàn ứng',
    'any.required': 'Chọn ứng tiền hoặc chi hoàn ứng'
  }),
  amount: Joi.number().integer().min(1).max(999_999_999_999).required().messages({
    'number.base': 'Số tiền phải là số',
    'number.integer': 'Số tiền phải là số nguyên',
    'number.min': 'Số tiền phải lớn hơn 0',
    'number.max': 'Số tiền quá lớn',
    'any.required': 'Nhập số tiền'
  }),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Ngày không hợp lệ',
    'any.required': 'Nhập ngày'
  }),
  content: Joi.string().trim().min(1).max(300).required().messages({
    'string.empty': 'Nhập nội dung',
    'string.max': 'Nội dung tối đa 300 ký tự',
    'any.required': 'Nhập nội dung'
  })
})

const validateId = (req, res, next) => {
  if (!OBJECT_ID_RULE.test(req.params.id || '')) {
    next(new ApiError(StatusCodes.BAD_REQUEST, OBJECT_ID_RULE_MESSAGE))
    return
  }
  next()
}

export const advanceLedgerValidation = {
  save: validateRequest(saveSchema),
  validateId
}
