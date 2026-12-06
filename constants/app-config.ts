import { SolanaCluster } from '@wallet-ui/react-native-web3js'
import { RPC } from '@/lib/wallet'

export class AppConfig {
  static name = 'Sift'
  static uri = 'https://github.com/Nughair/sift'
  static networks: SolanaCluster[] = [{ id: 'solana:mainnet', label: 'Mainnet', url: RPC }]
}
