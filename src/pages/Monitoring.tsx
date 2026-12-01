import { Alert, Grid, SimpleGrid, Table, Text } from '@chakra-ui/react'
import { txCostLabel } from '~components/account/txCostLabels'
import { PageHeader } from '~components/shared/PageHeader'
import { PageSection } from '~components/shared/PageSection'
import { RelativeTime } from '~components/shared/RelativeTime'
import { StatTile } from '~components/shared/StatTile'
import { TechnicalDetails, TechnicalField } from '~components/shared/TechnicalDetails'
import { Tooltip } from '~components/ui/Tooltip'
import { useElectionPriceFactors, useTxCosts } from '~hooks/useAccounts'
import { useChainInfo } from '~hooks/useVoconeApi'
import { parseApiDate } from '~utils/format'

const PRICE_FACTOR_HINTS: Record<string, string> = {
  k1: 'Weight of census size on election price.',
  k2: 'Weight of election duration on election price.',
  k3: 'Weight of encrypted voting on election price.',
  k4: 'Weight of anonymous voting on election price.',
  k5: 'Weight of ballots being overwritable on election price.',
  k6: 'Weight of expected voter turnout on election price.',
  k7: 'Size threshold that triggers the growth factor.',
}

/** Block age threshold after which the chain is considered stalled. */
const STALE_BLOCK_MS = 60_000

const MonitoringPage = () => {
  const chain = useChainInfo()
  const txCosts = useTxCosts()
  const priceFactors = useElectionPriceFactors()
  // chain/info returns rolling block-time averages in ms (1m, 10m, 1h, 6h, 24h);
  // the first non-zero entry is the most recent meaningful sample.
  const avgBlockMs = (chain.data?.blockTime ?? []).find((ms) => ms > 0) ?? 0
  const avgBlockSecs = avgBlockMs / 1000

  const lastBlockDate = parseApiDate(chain.data?.blockTimestamp)
  const blockAgeMs = lastBlockDate ? Date.now() - lastBlockDate.getTime() : undefined
  const producing = blockAgeMs !== undefined && blockAgeMs < STALE_BLOCK_MS

  // All cost entries except the validator-registration action, which no
  // longer applies to this chain.
  const costEntries = Object.entries(txCosts.data?.costs ?? {})
    .filter(([name]) => name !== 'SetAccountValidator')
    .sort(([a], [b]) => a.localeCompare(b))
  const factorEntries = Object.entries(priceFactors.data?.factors ?? {})

  return (
    <Grid gap={6} templateColumns='minmax(0, 1fr)'>
      <PageHeader title='Network status' subtitle='Block production, transaction pricing and chain configuration.' />

      {chain.error ? (
        <Alert.Root status='error'>
          <Alert.Indicator />
          <Alert.Title>Failed to fetch chain info</Alert.Title>
        </Alert.Root>
      ) : chain.data ? (
        <Alert.Root status={producing ? 'success' : 'warning'}>
          <Alert.Indicator />
          <Alert.Title>
            {producing ? 'The chain is producing blocks normally.' : 'The chain may be stalled — no recent block.'}
          </Alert.Title>
        </Alert.Root>
      ) : null}

      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={4}>
        <StatTile
          label='Block time'
          value={avgBlockSecs > 0 ? `${avgBlockSecs.toFixed(2)}s` : '—'}
          help='Average time between blocks over the last minute.'
        />
        <StatTile
          label='Last block'
          value={<RelativeTime value={chain.data?.blockTimestamp} mode='relative' />}
          help={`Height ${(chain.data?.height ?? 0).toLocaleString()}`}
        />
        <StatTile
          label='Max census size'
          value={(chain.data?.maxCensusSize ?? 0).toLocaleString()}
          help='The largest voter list a single election on this chain can support.'
        />
        <StatTile
          label='Indexed transactions'
          value={(chain.data?.transactionCount ?? 0).toLocaleString()}
          help='Total transactions recorded by this node so far.'
        />
      </SimpleGrid>

      <PageSection
        title='Transaction pricing'
        subtitle='What actions on this chain cost. Base costs are protocol constants; the election price also scales with census size, duration and voting options.'
      >
        <Text fontSize='sm' color='texts.subtle' mb={4}>
          For example, creating an election costs a base of{' '}
          {(txCosts.data?.costs?.NewProcess ?? 0).toLocaleString()}{' '}
          {(txCosts.data?.costs?.NewProcess ?? 0) === 1 ? 'token' : 'tokens'}, before the size/duration/encryption
          factors are applied.
        </Text>
        <Table.ScrollArea>
          <Table.Root size='sm' variant='outline'>
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeader>Action</Table.ColumnHeader>
                <Table.ColumnHeader textAlign='end'>Base cost</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {costEntries.map(([name, cost]) => (
                <Table.Row key={name}>
                  <Table.Cell>{txCostLabel(name)}</Table.Cell>
                  <Table.Cell textAlign='end'>{cost.toLocaleString()}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
      </PageSection>

      <TechnicalDetails json={chain.data ?? {}}>
        <TechnicalField label='Chain ID'>{chain.data?.chainId ?? '—'}</TechnicalField>
        <TechnicalField label='Circuit version'>{chain.data?.circuitVersion ?? '—'}</TechnicalField>
        <TechnicalField label='Network capacity'>{chain.data?.networkCapacity ?? 0}</TechnicalField>
        <TechnicalField label='Max census size'>{chain.data?.maxCensusSize ?? 0}</TechnicalField>
        {factorEntries.length > 0 && (
          <>
            <TechnicalField label='Election-price factors'>
              Base price {(priceFactors.data?.basePrice ?? 0).toLocaleString()}, capacity{' '}
              {(priceFactors.data?.capacity ?? 0).toLocaleString()} votes.
            </TechnicalField>
            <Table.ScrollArea>
              <Table.Root size='sm' variant='outline'>
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeader>Factor</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign='end'>Value</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {factorEntries.map(([key, value]) => (
                    <Table.Row key={key}>
                      <Table.Cell>
                        <Tooltip content={PRICE_FACTOR_HINTS[key] ?? key} showArrow>
                          <span>{key}</span>
                        </Tooltip>
                      </Table.Cell>
                      <Table.Cell textAlign='end'>{value}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Table.ScrollArea>
          </>
        )}
      </TechnicalDetails>
    </Grid>
  )
}

export default MonitoringPage
