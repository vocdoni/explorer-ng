import { Link, Table, Text } from '@chakra-ui/react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '~components/shared/EmptyState'
import { TableRowsSkeleton } from '~components/shared/LoadingSkeleton'
import { RelativeTime } from '~components/shared/RelativeTime'
import type { BlockListItem } from '~types/api'

interface Props {
  blocks: BlockListItem[]
  isLoading: boolean
}

export const LatestBlocksFeed = ({ blocks, isLoading }: Props) => {
  if (!isLoading && blocks.length === 0) return <EmptyState title='No blocks yet' py={6} />

  return (
    <Table.ScrollArea>
      <Table.Root size='sm' variant='outline'>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader>Height</Table.ColumnHeader>
            <Table.ColumnHeader>Time</Table.ColumnHeader>
            <Table.ColumnHeader textAlign='end'>Txs</Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {isLoading && blocks.length === 0 && <TableRowsSkeleton rows={6} columns={3} />}
          {blocks.map((b) => (
            <Table.Row key={b.hash}>
              <Table.Cell>
                <Link asChild variant='plain'>
                  <RouterLink to={`/block/${b.height}`}>
                    <Text as='span' fontSize='sm'>
                      {b.height.toLocaleString()}
                    </Text>
                  </RouterLink>
                </Link>
              </Table.Cell>
              <Table.Cell>
                <RelativeTime value={b.time} mode='relative' fontSize='sm' />
              </Table.Cell>
              <Table.Cell textAlign='end'>{b.txCount}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  )
}
