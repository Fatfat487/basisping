export const SAMPLE_CSVS: Record<'moomoo' | 'robinhood' | 'ibkr' | 'generic', { label: string; csv: string }> = {
  moomoo: {
    label: 'Moomoo',
    csv: String.raw`Code,Name,Qty,Market Price,Average Cost,Diluted Cost,Market Value,Today's P/L,Total P/L
US.AAPL,Apple Inc,25,231.40,198.20,198.20,5785.00,42.50,830.00
US.NVDA,NVIDIA Corp,40,138.10,121.55,121.55,5524.00,-18.00,662.00
HK.00700,Tencent Holdings,200,412.60,355.00,355.00,82520.00,320.00,11520.00
US.TSLA,Tesla Inc,12,248.90,265.30,265.30,2986.80,-9.60,-196.80`,
  },
  robinhood: {
    label: 'Robinhood',
    csv: String.raw`Symbol,Name,Quantity,Average Cost,Equity,Percent Change,Type
VOO,Vanguard S&P 500 ETF,8,462.15,5120.40,1.24%,stock
MSFT,Microsoft,6,388.70,2561.10,-0.42%,stock
AMD,Advanced Micro Devices,30,142.05,3984.00,2.10%,stock
SCHD,Schwab US Dividend Equity ETF,45,26.80,1239.75,0.15%,stock`,
  },
  ibkr: {
    label: 'IBKR',
    csv: String.raw`Statement,Header,Field Name,Field Value
Statement,Data,Title,Activity Statement
Open Positions,Header,DataDiscriminator,Asset Category,Currency,Symbol,Quantity,Mult,Cost Price,Cost Basis,Close Price,Value,Unrealized P/L,Code
Open Positions,Data,Summary,Stocks,USD,GOOGL,18,1,152.35,2742.30,171.20,3081.60,339.30,
Open Positions,Data,Summary,Stocks,USD,BRK B,10,1,441.10,4411.00,455.80,4558.00,147.00,
Open Positions,Data,Summary,Stocks,USD,JNJ,22,1,158.90,3495.80,151.25,3327.50,-168.30,
Open Positions,Total,,Stocks,USD,,,,10649.10,,10967.10,318.00,
Open Positions,Data,Summary,Stocks,USD,KO,60,1,62.40,3744.00,63.10,3786.00,42.00,`,
  },
  generic: {
    label: 'Generic',
    csv: String.raw`ticker,shares,cost_basis
SPY,5,512.30
QQQ,10,438.75
AMZN,14,176.40
META,3,505.10`,
  },
}
