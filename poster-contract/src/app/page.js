"use client";
import 'bootstrap/dist/css/bootstrap.min.css';

import { useEffect, useState, useCallback } from "react";
import Web3 from "web3";

export default function Home() {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [abi, setAbi] = useState(null);
  const [contractAddress, setContractAddress] = useState(null);
  const [posts, setPosts] = useState([]);
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("");
  const [filterTag, setFilterTag] = useState("");
  const [posting, setPosting] = useState(false);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [balanceWarning, setBalanceWarning] = useState("");
  const [contractError, setContractError] = useState("");
  const CHAIN_ID = 11155111; // Sepolia
  const CONTRACT_JSON_PATH = "/Poster.json";

  const checkNetwork = useCallback(async () => {
    if (!window.ethereum) return;
    try {
      const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
      const chainIdNumber = parseInt(currentChainId, 16);
      setChainId(chainIdNumber);
      
      if (chainIdNumber !== CHAIN_ID) {
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: `0x${CHAIN_ID.toString(16)}` }],
          });
        } catch (switchError) {
          if (switchError.code === 4902) {
            alert(`Пожалуйста, добавьте сеть Sepolia в MetaMask`);
          }
        }
      }
    } catch (error) {
      console.error("Ошибка проверки сети:", error);
    }
  }, []);

  useEffect(() => {
    fetch(CONTRACT_JSON_PATH)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        return res.json();
      })
      .then(json => {
        if (!json.abi) {
          throw new Error("ABI не найден в JSON файле");
        }
        setAbi(json.abi);
        
        const networks = json.networks || {};
        const networkKey = Object.keys(networks).find(
          k => parseInt(k) === CHAIN_ID || k === CHAIN_ID.toString()
        );
        
        if (networkKey && networks[networkKey].address) {
          setContractAddress(networks[networkKey].address);
          setContractError("");
        } else {
          setContractError(`Адрес контракта для сети ${CHAIN_ID} не найден. Укажите вручную.`);
          console.warn("Contract address for chain", CHAIN_ID, "not found in Poster.json");
        }
      })
      .catch(err => {
        console.error("Failed to load Poster.json:", err);
        setContractError(`Не удалось загрузить ABI: ${err.message}`);
      });
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.ethereum) {
      const w3 = new Web3(window.ethereum);
      setWeb3(w3);
      
      // Проверяем сеть при загрузке
      checkNetwork();
      
      // Слушатели событий
      window.ethereum.on("accountsChanged", (accounts) => {
        setAccount(accounts[0] || null);
        setBalanceWarning(""); // Очищаем предупреждение
      });
      
      window.ethereum.on("chainChanged", () => {
        window.location.reload(); // Перезагружаем при смене сети
      });
      
      // Проверяем подключенный аккаунт
      window.ethereum.request({ method: 'eth_accounts' })
        .then(accounts => {
          if (accounts.length > 0) {
            setAccount(accounts[0]);
          }
        })
        .catch(console.error);
    }
    
    // Очистка слушателей
    return () => {
      if (window.ethereum?.removeListener) {
        window.ethereum.removeListener("accountsChanged", () => {});
        window.ethereum.removeListener("chainChanged", () => {});
      }
    };
  }, [checkNetwork]);

  const connect = async () => {
    if (!window.ethereum) {
      alert("MetaMask не найден — откройте эту страницу в браузере с MetaMask.");
      return;
    }
    
    try {
      // Сначала проверяем сеть
      await checkNetwork();
      
      const accounts = await window.ethereum.request({ 
        method: "eth_requestAccounts" 
      });
      setAccount(accounts[0]);
      setWeb3(new Web3(window.ethereum));
    } catch (e) {
      console.error(e);
      alert("Пользователь отклонил запрос или произошла ошибка: " + (e.message || e));
    }
  };

  const getContract = () => {
    if (!web3) throw new Error("Web3 не инициализирован");
    if (!abi) throw new Error("ABI не загружен");
    if (!contractAddress) throw new Error("Адрес контракта не задан");
    return new web3.eth.Contract(abi, contractAddress);
  };

  const sendPost = async () => {
    try {
      if (!account) { 
        alert("Сначала подключитесь к кошельку"); 
        return; 
      }
      if (!content.trim()) { 
        alert("Введите текст поста"); 
        return; 
      }
      if (chainId !== CHAIN_ID) {
        alert(`Пожалуйста, переключитесь на сеть Sepolia (ID: ${CHAIN_ID})`);
        return;
      }
      
      setPosting(true);
      setBalanceWarning("");
      const contract = getContract();

      // Проверяем баланс токенов
      const tokenAddress = await contract.methods.tokenAddress().call();
      const tokenContract = new web3.eth.Contract([
        {
          "constant": true,
          "inputs": [{"name": "_owner", "type": "address"}],
          "name": "balanceOf",
          "outputs": [{"name": "balance", "type": "uint256"}],
          "payable": false,
          "stateMutability": "view",
          "type": "function"
        },
        {
          "constant": true,
          "inputs": [],
          "name": "decimals",
          "outputs": [{"name": "", "type": "uint8"}],
          "payable": false,
          "stateMutability": "view",
          "type": "function"
        }
      ], tokenAddress);

      const [balance, decimals, threshold] = await Promise.all([
        tokenContract.methods.balanceOf(account).call(),
        tokenContract.methods.decimals().call(),
        contract.methods.threshold().call()
      ]);

      const balanceNum = parseInt(balance);
      const thresholdNum = parseInt(threshold);
      
      if (balanceNum < thresholdNum) {
        const adjustedThreshold = thresholdNum / (10 ** parseInt(decimals));
        const adjustedBalance = balanceNum / (10 ** parseInt(decimals));
        setBalanceWarning(`У вас недостаточно токенов для публикации! Требуется: ${adjustedThreshold}, у вас: ${adjustedBalance}`);
        setPosting(false);
        return;
      }

      // Отправляем пост
      const gas = await contract.methods.post(content, tag).estimateGas({ from: account });
      const tx = await contract.methods.post(content, tag).send({ 
        from: account, 
        gas: Math.floor(gas * 1.2) // Добавляем 20% запаса
      });
      console.log("Транзакция успешна:", tx);
      
      // Обновляем список постов
      await fetchPosts();
      
      // Очищаем форму
      setContent("");
      setTag("");
    } catch (e) {
      console.error(e);
      const errorMsg = e.message || e.toString();
      if (errorMsg.includes("User denied transaction")) {
        alert("Транзакция отклонена пользователем");
      } else if (errorMsg.includes("insufficient funds")) {
        alert("Недостаточно ETH для газа");
      } else {
        alert("Ошибка при отправке: " + errorMsg);
      }
    } finally {
      setPosting(false);
    }
  };

  const fetchPosts = useCallback(async (fromBlock = 0) => {
    try {
      setLoadingPosts(true);
      const contract = getContract();
      
      // Получаем текущий блок для оптимизации
      const latestBlock = await web3.eth.getBlockNumber();
      const from = Math.max(latestBlock - 10000, fromBlock); // Ограничиваем 10к блоков
      
      const options = { 
        fromBlock: from, 
        toBlock: "latest" 
      };
      
      // Для фильтрации по тегу - используем строку, Solidity сам ее хеширует
      if (filterTag && filterTag.trim() !== "") {
        options.filter = { tag: filterTag };
      }
      
      const events = await contract.getPastEvents("NewPost", options);
      const parsed = events.map(e => ({
        txHash: e.transactionHash,
        blockNumber: e.blockNumber,
        user: e.returnValues.user,
        content: e.returnValues.content,
        tag: e.returnValues.tag || filterTag // Используем исходный тег
      })).reverse();
      
      setPosts(parsed);
    } catch (e) {
      console.error("fetchPosts error:", e);
      alert("Ошибка при чтении событий: " + (e.message || e));
    } finally {
      setLoadingPosts(false);
    }
  }, [web3, abi, contractAddress, filterTag]);

  const applyFilter = async (ev) => {
    ev?.preventDefault();
    await fetchPosts();
  };

  const clearFilter = async () => {
    setFilterTag("");
    // Не сразу обновляем, ждем ререндера
    setTimeout(() => fetchPosts(), 0);
  };

  return (
    <main className="container my-5">
      <h1 className="text-center mb-4">Poster UI</h1>

      {chainId !== CHAIN_ID && (
        <div className="alert alert-warning">
          <strong>Внимание!</strong> Вы подключены к сети ID: {chainId}. 
          Требуется сеть Sepolia (ID: {CHAIN_ID}).
          <button 
            onClick={checkNetwork} 
            className="btn btn-sm btn-warning ms-2"
          >
            Переключить сеть
          </button>
        </div>
      )}

      <section className="mb-4">
        <div className="mb-3">
          <label htmlFor="contractAddress" className="form-label">
            <strong>Contract address:</strong>
            {contractError && (
              <span className="text-danger ms-2">{contractError}</span>
            )}
          </label>
          <input
            id="contractAddress"
            className="form-control"
            value={contractAddress || ""}
            onChange={(e) => setContractAddress(e.target.value)}
            placeholder="0x..."
          />
        </div>
        <div className="d-flex align-items-center gap-2">
          <button 
            onClick={connect} 
            className="btn btn-primary"
            disabled={!!account}
          >
            {account 
              ? `Connected: ${account.slice(0, 6)}...${account.slice(-4)}` 
              : "Connect MetaMask"}
          </button>
          <button 
            onClick={() => fetchPosts()} 
            className="btn btn-outline-secondary"
            disabled={loadingPosts}
          >
            {loadingPosts ? "Loading..." : "Load posts"}
          </button>
          {account && chainId && (
            <span className="badge bg-secondary">
              Network: {chainId === CHAIN_ID ? "Sepolia ✓" : `ID: ${chainId}`}
            </span>
          )}
        </div>
      </section>

      <section className="mb-4">
        <h2>New post</h2>
        <div className="mb-3">
          <textarea
            className="form-control"
            rows={3}
            placeholder="Text..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={posting}
          />
        </div>
        <div>
          <input
            className="form-control mb-3"
            placeholder="Tag (optional)"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            disabled={posting}
          />
          <button 
            onClick={sendPost} 
            className="btn btn-success" 
            disabled={posting || !account}
          >
            {posting ? "Posting..." : "Post"}
          </button>
        </div>
        {balanceWarning && (
          <div className="alert alert-warning mt-3">
            {balanceWarning}
            <div className="mt-2">
              <small>
                Чтобы получить токены, обратитесь к владельцу контракта.
              </small>
            </div>
          </div>
        )}
      </section>

      <section className="mb-4">
        <h2>Filter posts</h2>
        <form onSubmit={applyFilter} className="d-flex">
          <input
            className="form-control me-2"
            placeholder="Filter by tag (exact match)"
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            disabled={loadingPosts}
          />
          <button 
            type="submit" 
            className="btn btn-primary me-2"
            disabled={loadingPosts}
          >
            Apply
          </button>
          <button 
            type="button" 
            onClick={clearFilter} 
            className="btn btn-outline-danger"
            disabled={loadingPosts}
          >
            Clear
          </button>
        </form>
        {filterTag && (
          <div className="mt-2">
            <small className="text-muted">
              Фильтр по тегу: <strong>{filterTag}</strong>
            </small>
          </div>
        )}
      </section>

      <section>
        <h2>Posts ({posts.length})</h2>
        {loadingPosts && <div className="alert alert-info">Loading posts...</div>}
        {!loadingPosts && posts.length === 0 && (
          <div className="alert alert-warning">No posts yet</div>
        )}
        <ul className="list-group">
          {posts.map((p, i) => (
            <li key={`${p.txHash}-${i}`} className="list-group-item">
              <div><strong>By:</strong> {p.user}</div>
              <div><strong>Content:</strong> {p.content}</div>
              <div><strong>Tag:</strong> {p.tag}</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                tx: {p.txHash.slice(0, 10)}... | block: {p.blockNumber}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}