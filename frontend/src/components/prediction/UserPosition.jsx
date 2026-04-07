import { useStore } from '@/store';
import React from 'react'
import { Card, CardHeader, CardTitle, CardBody } from 'reend-components';



const UserPosition = ({marketId}) => {
    const { userPositions } = useStore();
    const userPosition = userPositions.find(p => p.marketId === marketId) || { yesShares: '0', noShares: '0' };

  return (
        <Card>
          <CardHeader>
            <CardTitle>Your Position</CardTitle>
          </CardHeader>
          <CardBody>
            <p>YES Shares: {userPosition.yesShares}</p>
            <p>NO Shares: {userPosition.noShares}</p>
            {userPosition.claimed && <p className="text-yellow-600">Claimed</p>}
          </CardBody>
        </Card>
  )
}

export default UserPosition