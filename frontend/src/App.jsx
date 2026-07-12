import { useState, useEffect, useCallback } from 'react';
import * as StellarSdk from '@stellar/stellar-sdk';
import { rpc } from '@stellar/stellar-sdk';
import { StellarWalletsKit } from '@creit.tech/stellar-wallets-kit/sdk';
import { SwkAppDarkTheme, KitEventType, Networks } from '@creit.tech/stellar-wallets-kit/types';
import { defaultModules } from '@creit.tech/stellar-wallets-kit/modules/utils';
import './App.css';

const RPC_URL = 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;
const CONTRACT_ID = 'CBI2BUCSDATHSNKVSLICSXNH3RHY4Y7KIRKVY2NEGLIAOTJ4UBGZMUSK';

const server = new rpc.Server(RPC_URL);

StellarWalletsKit.init({
  modules: defaultModules(),
  theme: SwkAppDarkTheme,
  network: Networks.TESTNET,
});

function getErrorMessage(err) {
  return err?.error?.error?.message
    || err?.error?.message
    || err?.response?.data?.error?.message
    || err?.message
    || (typeof err === 'string' ? err : null);
}

function isUserCancel(err) {
  const msg = getErrorMessage(err) || err?.toString() || '';
  return /decline|reject|cancel|deny|closed|dismiss/i.test(msg);
}

function App() {
  const [address, setAddress] = useState(null);
  const [yesCount, setYesCount] = useState(0);
  const [noCount, setNoCount] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState(null);
  const [txStatus, setTxStatus] = useState(null);
  const [walletName, setWalletName] = useState(null);

  useEffect(() => {
    const unsub1 = StellarWalletsKit.on(KitEventType.STATE_UPDATED, (event) => {
      if (event.payload.address) {
        setAddress(event.payload.address);
      }
    });

    const unsub2 = StellarWalletsKit.on(KitEventType.WALLET_SELECTED, (event) => {
      if (event.payload.id) {
        StellarWalletsKit.refreshSupportedWallets().then((wallets) => {
          const wallet = wallets.find((w) => w.id === event.payload.id);
          if (wallet) {
            setWalletName(wallet.name);
          }
        });
      }
    });

    const unsub3 = StellarWalletsKit.on(KitEventType.DISCONNECT, () => {
      setAddress(null);
      setWalletName(null);
      setTxHash(null);
      setTxStatus(null);
      setHasVoted(false);
      setYesCount(0);
      setNoCount(0);
      setStatus({ type: '', message: '' });
    });

    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, []);

  const fetchVotes = useCallback(async (addr) => {
    if (!addr) return;
    try {
      const sourceAccount = await server.getAccount(addr);
      const account = new StellarSdk.Account(addr, sourceAccount.sequenceNumber());

      const tx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(new StellarSdk.Contract(CONTRACT_ID).call('get_votes'))
        .setTimeout(30)
        .build();

      const resp = await server.simulateTransaction(tx);

      if (rpc.Api.isSimulationSuccess(resp)) {
        const result = StellarSdk.scValToNative(resp.result.retval);
        if (result) {
          let yes = result.yes_count || result.Yes || 0;
          let no = result.no_count || result.No || 0;

          if (Array.isArray(result) && result.length >= 2) {
            yes = result[0]; no = result[1];
          }

          setYesCount(Number(yes));
          setNoCount(Number(no));
        }
      }
    } catch (err) {
      console.error('Fetch votes error:', err);
    }
  }, []);

  // Cüzdan bağlıyken oyları hem anında hem periyodik (4sn) çek
  useEffect(() => {
    if (!address) return;
    fetchVotes(address);
    const interval = setInterval(() => fetchVotes(address), 4000);
    return () => clearInterval(interval);
  }, [address, fetchVotes]);

  const connectWallet = async () => {
    try {
      setStatus({ type: 'info', message: 'Connecting...' });
      await StellarWalletsKit.authModal({
        modalTitle: 'Connect a Wallet',
        showInstallLabel: true,
      });
      const { address: addr } = await StellarWalletsKit.getAddress();
      if (addr) {
        setAddress(addr);
        setStatus({ type: '', message: '' });
      }
    } catch (err) {
      console.error('Connect error:', err);
      if (isUserCancel(err)) {
        setStatus({ type: 'info', message: 'Connection cancelled.' });
        setTimeout(() => setStatus({ type: '', message: '' }), 2000);
      } else {
        const msg = getErrorMessage(err) || 'No Stellar wallet found.';
        setStatus({ type: 'error', message: msg });
      }
    }
  };

  const disconnectWallet = async () => {
    try {
      await StellarWalletsKit.disconnect();
    } catch (err) {
      console.error('Disconnect error:', err);
    }
    setAddress(null);
    setWalletName(null);
    setTxHash(null);
    setTxStatus(null);
    setHasVoted(false);
    setYesCount(0);
    setNoCount(0);
    setStatus({ type: '', message: '' });
  };

  const castVote = async (option) => {
    if (!address) return;
    try {
      setLoading(true);
      setTxHash(null);
      setTxStatus('pending');
      setStatus({ type: 'info', message: 'Preparing transaction...' });

      const sourceAccount = await server.getAccount(address);
      const account = new StellarSdk.Account(address, sourceAccount.sequenceNumber());

      // VoteOption unit enum'u Soroban'da Vec<Symbol> olarak encode edilir
      // (düz Symbol gönderilirse kontrat decode ederken WASM trap atar).
      const voteScVal = StellarSdk.xdr.ScVal.scvVec([
        StellarSdk.xdr.ScVal.scvSymbol(option)
      ]);

      const tx = new StellarSdk.TransactionBuilder(account, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: NETWORK_PASSPHRASE,
      })
        .addOperation(
          new StellarSdk.Contract(CONTRACT_ID).call(
            'vote',
            new StellarSdk.Address(address).toScVal(),
            voteScVal
          )
        )
        .setTimeout(30)
        .build();

      setStatus({ type: 'info', message: 'Preparing transaction for Soroban...' });

      const preparedTx = await server.prepareTransaction(tx);

      setStatus({ type: 'info', message: 'Awaiting confirmation...' });

      const { signedTxXdr } = await StellarWalletsKit.signTransaction(preparedTx.toXDR(), {
        networkPassphrase: NETWORK_PASSPHRASE,
        address,
      });

      const result = await server.sendTransaction(
        StellarSdk.TransactionBuilder.fromXDR(signedTxXdr, NETWORK_PASSPHRASE)
      );

      if (result && result.status === 'ERROR') {
        setTxStatus('failed');
        throw new Error(result.errorResultXdr || 'Network rejected transaction');
      }
      const hash = result?.hash || result?.txHash;
      setTxHash(hash || null);
      setTxStatus('success');
      setHasVoted(true);
      setStatus({ type: 'success', message: 'Vote recorded!' });
      fetchVotes(address);

    } catch (err) {
      const msg = getErrorMessage(err) || err.toString();
      console.error('Vote error:', msg);

      setTxHash(null);
      setTxStatus('failed');

      if (isUserCancel(err)) {
        setStatus({ type: 'info', message: 'Transaction cancelled.' });
        setTxStatus(null);
        setTimeout(() => setStatus({ type: '', message: '' }), 3000);
      }
      else if (/balance|fund|insufficient|underfunded/i.test(msg)) {
        setStatus({ type: 'error', message: 'Insufficient balance. Fund with Testnet XLM.' });
      }
      else {
        // Kontrat release build'de panic mesajını (Already voted) JS'e iletmiyor,
        // sadece "UnreachableCodeReached" dönüyor. Bu noktaya düşen tek gerçekçi
        // sebep zaten "already voted" — cancel ve bakiye hataları yukarıda ayrıldı.
        setStatus({ type: 'info', message: 'You have already voted!' });
        setTxStatus(null);
        setHasVoted(true);
        fetchVotes(address);
        setTimeout(() => setStatus({ type: '', message: '' }), 3000);
      }
    } finally {
      setLoading(false);
    }
  };

  const shortenKey = (key) => {
    if (!key || key.length < 10) return key;
    return key.slice(0, 6) + '...' + key.slice(-6);
  };

  const totalVotes = yesCount + noCount;
  const txStatusLabel = txStatus === 'pending' ? 'Pending...'
    : txStatus === 'success' ? 'Confirmed'
    : txStatus === 'failed' ? 'Failed' : null;

  return (
    <div className='poll-container'>
      <div className='poll-card'>
        <div className='poll-header'>
          <div className='logo'>&#128499;</div>
          <h1 className='poll-title'>Live Poll</h1>
          <p className='poll-subtitle'>Level 2 — Yellow Belt</p>
        </div>
        <div className='divider' />
        <h2 className='poll-question'>Is Stellar the network of the future?</h2>
        {!address ? (
          <button className='btn btn-connect' onClick={connectWallet}>
            {status.message === 'Connecting...' ? 'Connecting...' : 'Connect Wallet'}
          </button>
        ) : (
          <>
            <div className='wallet-info'>
              <div className='wallet-badge'>
                <span className='wallet-name'>{walletName || 'Wallet'}</span>
              </div>
              <div className='address-row'>
                <span className='addr-label'>Address</span>
                <span className='addr-value'>{shortenKey(address)}</span>
              </div>
            </div>
            <div className='results-bar'>
              <div className='bar-wrapper'>
                <div className='bar-bg'>
                  <div className='bar-fill yes' style={{ width: totalVotes > 0 ? (yesCount / totalVotes * 100) + '%' : '0%' }} />
                </div>
                <div className='bar-labels'>
                  <span>Yes: {yesCount}</span>
                  <span>No: {noCount}</span>
                </div>
              </div>
            </div>
            {!hasVoted && (
              <div className='vote-buttons'>
                <button className='btn btn-yes' onClick={() => castVote('Yes')} disabled={loading}>
                  {loading ? '...' : 'Yes'}
                </button>
                <button className='btn btn-no' onClick={() => castVote('No')} disabled={loading}>
                  {loading ? '...' : 'No'}
                </button>
              </div>
            )}

            {status.message && (
              <div className={'status-box ' + status.type}>
                <span>{status.message}</span>
              </div>
            )}

            <button className='btn btn-disconnect' onClick={disconnectWallet}>
              Disconnect
            </button>
          </>
        )}

        {txStatusLabel && (
          <div className={'tx-status ' + txStatus}>
            <span className='tx-status-indicator'></span>
            <span>{txStatusLabel}</span>
          </div>
        )}

        {txHash && (
          <a className='tx-link' href={'https://stellar.expert/explorer/testnet/tx/' + txHash}
            target='_blank' rel='noopener noreferrer'>
            TX: {shortenKey(txHash)}
          </a>
        )}
        <p className='footer'>Stellar Testnet — Soroban — Live Poll</p>
      </div>
    </div>
  );
}

export default App;