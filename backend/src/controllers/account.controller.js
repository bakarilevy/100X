import { Decimal } from 'decimal.js';
import { eq } from 'drizzle-orm';
import * as schema from '../models/schema.js';
import { DatabaseUtils } from '../models/database.js';


export const requestWithdrawal = async (req, res) => {
  try {
    const userId = req.userId;
    const { amount, toAddress } = req.body;

    if (!amount || new Decimal(amount).lte(0)) {
      return res.status(400).json({ success: false, error: 'Invalid amount' });
    }

    const result = await DatabaseUtils.withTransaction(async (tx) => {
        const balanceRow = await tx.select()
        .from(schema.userBalances)
        .where(eq(schema.userBalances.userId, userId))
        .for('update');

        if (!balanceRow.length) throw new Error('User balance not found');
        const currentBalance = new Decimal(balanceRow[0].balance);
        if (currentBalance.lt(amount)) throw new Error('Insufficient balance');

        const user = await tx.select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .for('update');

        const destination = toAddress || user[0].walletAddress;

        // Create withdrawal record
        const [withdrawal] = await tx.insert(schema.withdrawals)
        .values({ userId, toAddress: destination, amount, status: 'pending' })
        .returning();

        // Deduct amount from balance directly
        const newBalance = currentBalance.minus(amount);
        await tx.update(schema.userBalances)
        .set({ balance: newBalance.toString(), updatedAt: new Date() })
        .where(eq(schema.userBalances.userId, userId));

        // Record transaction
        await tx.insert(schema.transactions).values({
        userId,
        type: 'withdrawal',
        amount: `-${amount}`,
        balanceAfter: newBalance.toString(),
        referenceId: withdrawal.id,
        });

        return withdrawal;
    });

    res.status(200).json({
      success: true,
      withdrawalId: result.id,
      status: 'pending',
      message: 'Withdrawal request received and funds reserved',
    });
  } catch (error) {
    console.error(`Error in account.controller requestWithdrawal: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
};

export const checkDeposit = async (req, res) => {
  try {
    const userId = req.userId;
    const { txHash } = req.params;

    const deposit = await DatabaseUtils.getDepositByTxHash(txHash);
    if (!deposit || deposit.userId !== userId) {
        return res.status(404).json({ 
            success: false, 
            error: 'Deposit not found' 
        });
    }

    res.status(200).json({
      success: true,
      deposit,
    });
  } catch (error) {
    console.error(`Error in account.controller checkDeposit: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
};

export const getDeposits = async (req, res) => {
  try {
    const userId = req.userId;

    const deposits = await DatabaseUtils.getUserDeposits(userId, 10);

    res.status(200).json({
      success: true,
      deposits,
    });
  } catch (error) {
    console.error(`Error in account.controller getDeposits: ${error}`);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
    });
  }
};

export const getUsersTransactions = async (req, res) => {
    try {
        const userId = req.userId;
        const {limit} = req.query;

        const transactions = await DatabaseUtils.getTransactions(userId, limit);
        
        res.status(200).json({
            success: true,
            transactions,
        })

    } catch(error) {
      console.error(`Error in account.controller getUsersTransactions: ${error}`);
        res.status(500).json({
        success: false,
        error: 'Internal Server Error',
      });   
    }
}

export const getUserBalance = async (req, res) => {
    try {
        const userId = req.userId;

        const balance = await DatabaseUtils.getUserBalance(userId);

        res.status(200).json({
            success: true,
            balance,
        })

    } catch(error) {
      console.error(`Error in account.controller getUserBalance: ${error}`);
        res.status(500).json({
        success: false,
        error: 'Internal Server Error',
      });   
    }
}