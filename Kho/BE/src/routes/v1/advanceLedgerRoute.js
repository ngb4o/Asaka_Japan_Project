import express from 'express'
import { advanceLedgerController } from '~/controllers/advanceLedgerController'
import { advanceLedgerValidation } from '~/validations/advanceLedgerValidation'

const Router = express.Router()

Router.route('/')
  .get(advanceLedgerController.getList)
  .post(advanceLedgerValidation.save, advanceLedgerController.create)

Router.route('/:id')
  .put(advanceLedgerValidation.validateId, advanceLedgerValidation.save, advanceLedgerController.update)
  .delete(advanceLedgerValidation.validateId, advanceLedgerController.remove)

export const advanceLedgerRoute = Router
