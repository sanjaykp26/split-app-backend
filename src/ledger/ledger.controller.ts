import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { CreateExpenseDto, CreatePaymentDto, SaveGroupDto } from './ledger.dto.js';
import { LedgerService } from './ledger.service.js';

// No @Public(): every route here needs a signed-in user.
@Controller()
export class LedgerController {
  constructor(private readonly ledger: LedgerService) {}

  @Get('data')
  everything(@CurrentUser('id') owner: string) {
    return this.ledger.everything(owner);
  }

  @Delete('data')
  @HttpCode(204)
  clear(@CurrentUser('id') owner: string) {
    return this.ledger.clear(owner);
  }

  @Put('groups/:id')
  saveGroup(
    @CurrentUser('id') owner: string,
    @Param('id') id: string,
    @Body() body: SaveGroupDto,
  ) {
    return this.ledger.saveGroup(owner, id, body);
  }

  @Delete('groups/:id')
  @HttpCode(204)
  deleteGroup(@CurrentUser('id') owner: string, @Param('id') id: string) {
    return this.ledger.deleteGroup(owner, id);
  }

  @Post('expenses')
  addExpense(@CurrentUser('id') owner: string, @Body() body: CreateExpenseDto) {
    return this.ledger.addExpense(owner, body);
  }

  @Put('expenses/:id')
  updateExpense(
    @CurrentUser('id') owner: string,
    @Param('id') id: string,
    @Body() body: CreateExpenseDto,
  ) {
    return this.ledger.updateExpense(owner, id, body);
  }

  @Delete('expenses/:id')
  @HttpCode(204)
  deleteExpense(@CurrentUser('id') owner: string, @Param('id') id: string) {
    return this.ledger.deleteExpense(owner, id);
  }

  @Post('payments')
  addPayment(@CurrentUser('id') owner: string, @Body() body: CreatePaymentDto) {
    return this.ledger.addPayment(owner, body);
  }

  @Delete('payments/:id')
  @HttpCode(204)
  deletePayment(@CurrentUser('id') owner: string, @Param('id') id: string) {
    return this.ledger.deletePayment(owner, id);
  }
}
