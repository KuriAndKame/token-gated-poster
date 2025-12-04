const Poster = artifacts.require("Poster");
const Token = artifacts.require("Token");

// THRESHOLD должен быть в wei (10 * 10^18) поскольку токен имеет decimals = 18
const THRESHOLD = web3.utils.toWei("10", "ether");

contract("Poster", (accounts) => {
  it("post ok", async () => {
    const creator = accounts[0];
    
    // Передаем 100 токенов (без умножения, контракт сам умножит на 10^18)
    const tokenInstance = await Token.new("TestToken", "TTKN", 100, {
      from: creator,
    });
    
    const posterInstance = await Poster.new(tokenInstance.address, THRESHOLD, {
      from: creator,
    });
    
    // Баланс создателя должен быть 100 * 10^18
    const creatorBalance = await tokenInstance.balanceOf(creator);
    const expectedBalance = web3.utils.toWei("100", "ether");
    assert.equal(creatorBalance.toString(), expectedBalance);
    
    const eventsBefore = await posterInstance.getPastEvents("NewPost");
    assert.deepEqual(eventsBefore, []);
    
    const content = "Hello, world!";
    const tag = "hello";
    
    await posterInstance.post(content, tag, { from: creator });
    
    const eventsAfter = await posterInstance.getPastEvents("NewPost");
    assert.equal(eventsAfter.length, 1);
    
    const postedEvent = eventsAfter[0];
    assert.equal(postedEvent.args.user, creator);
    assert.equal(postedEvent.args.content, content);
    assert.equal(postedEvent.args.tag, web3.utils.keccak256(tag));
  });
  
  it("not enough tokens", async () => {
    const creator = accounts[0];
    const malicious = accounts[1];
    
    const tokenInstance = await Token.new("TestToken", "TTKN", 100, {
      from: creator,
    });
    
    const posterInstance = await Poster.new(tokenInstance.address, THRESHOLD, {
      from: creator,
    });
    
    // Проверяем балансы (в wei)
    const creatorBalance = await tokenInstance.balanceOf(creator);
    const maliciousBalance = await tokenInstance.balanceOf(malicious);
    const expectedBalance = web3.utils.toWei("100", "ether");
    
    assert.equal(creatorBalance.toString(), expectedBalance);
    assert.equal(maliciousBalance.toString(), "0");
    
    const content = "Hello, world!";
    const tag = "hello";
    
    try {
      await posterInstance.post(content, tag, { from: malicious });
      assert.fail('Should have thrown an error');
    } catch (e) {
      assert.ok(e);
      // Проверяем сообщение об ошибке
      assert.include(e.message, "not enough tokens");
    }
  });
});