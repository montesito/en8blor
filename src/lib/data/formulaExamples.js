export const MY_FORMULA_EXAMPLES = {
    "LET": [
        "=LET(a, A1, b, B1, result, a*b, result)",
        "=LET(sales, A1, target, 1000, IF(sales > target, sales * 0.1, 0))",
        "=LET(data, A1:A10, avg, AVERAGE(data), FILTER(data, data > avg))"
    ],
    "IF": [
        "=IF(A1 > 10, \"Above Limit\", \"Within Limit\")",
        "=IF(AND(A1 > 0, B1 < 100), \"Valid\", \"Invalid\")",
        "=IF(ISBLANK(A1), \"Empty\", \"Contains Data\")"
    ],
    "SUM": [
        "=SUM(A1:A10)",
        "=SUM(Sales[Amount])",
        "=SUM(A1, B1, C1:C10)"
    ],
    "VLOOKUP": [
        "=VLOOKUP(A1, B1:D100, 2, FALSE)",
        "=IFERROR(VLOOKUP(A1, B1:D100, 2, FALSE), \"Not Found\")",
        "=VLOOKUP(A1, $A$1:$B$50, 2, FALSE)"
    ],
    "HLOOKUP": [
        "=HLOOKUP(A1, B1:Z10, 2, FALSE)",
        "=HLOOKUP(\"January\", A1:L10, 5, FALSE)"
    ],
    "XLOOKUP": [
        "=XLOOKUP(A1, B1:B100, C1:C100, \"Not Found\")",
        "=XLOOKUP(A1, Employees[ID], Employees[Name])",
        "=XLOOKUP(A1, $B$1:$B$100, $C$1:$C$100, 0, 1, 1)"
    ],
    "INDEX": [
        "=INDEX(A1:C10, 2, 3)",
        "=INDEX(A1:A10, MATCH(E1, B1:B10, 0))",
        "=INDEX(DataRange, 1, 1)"
    ],
    "MATCH": [
        "=MATCH(A1, B1:B100, 0)",
        "=MATCH(\"*\"&E1&\"*\", A:A, 0)"
    ],
    "OFFSET": [
        "=OFFSET(A1, 1, 1)",
        "=SUM(OFFSET(A1, 0, 0, 10, 1))",
        "=AVERAGE(OFFSET(A1, 0, 0, COUNT(A:A), 1))"
    ],
    "INDIRECT": [
        "=INDIRECT(\"A1\")",
        "=INDIRECT(B1)",
        "=SUM(INDIRECT(\"A1:A\" & B1))"
    ],
    "SUMIFS": [
        "=SUMIFS(C1:C100, A1:A100, \">100\", B1:B100, \"Approved\")",
        "=SUMIFS(Sales[Amount], Sales[Region], \"North\", Sales[Product], \"Widget\")"
    ],
    "COUNTIFS": [
        "=COUNTIFS(A1:A100, \"Red\", B1:B100, \">50\")",
        "=COUNTIFS(A1:A100, \">=10\", A1:A100, \"<=20\")"
    ],
    "MAXIFS": [
        "=MAXIFS(D1:D100, A1:A100, \"East\", B1:B100, \"<\"&TODAY())",
        "=MAXIFS(Sales, Regions, \"West\")"
    ],
    "MINIFS": [
        "=MINIFS(D1:D100, A1:A100, \"East\", B1:B100, \">0\")"
    ],
    "FILTER": [
        "=FILTER(A1:C100, B1:B100 > 0, \"No Results\")",
        "=FILTER(A1:C100, (B1:B100 > 100) * (C1:C100 = \"Active\"), \"None\")",
        "=FILTER(Data, ISNUMBER(SEARCH(\"Target\", Names)))"
    ],
    "SORT": [
        "=SORT(A1:C100, 1, 1)",
        "=SORT(FILTER(A1:C100, B1:B100=\"Dept A\"), 3, -1)"
    ],
    "UNIQUE": [
        "=UNIQUE(A1:A100)",
        "=UNIQUE(SORT(A1:A100))"
    ],
    "SEQUENCE": [
        "=SEQUENCE(10, 1, 1, 1)",
        "=SEQUENCE(5, 5, 10, 10)"
    ],
    "SMALL": [
        "=SMALL(A1:A100, 1)",
        "=SMALL(A1:A100, 2)",
        "=SMALL(Sales, 10)"
    ],
    "LARGE": [
        "=LARGE(A1:A100, 1)",
        "=LARGE(Sales, 5)"
    ],
    "AVERAGE": [
        "=AVERAGE(B2:B20)",
        "=AVERAGE(Sales[Amount])"
    ],
    "MEDIAN": [
        "=MEDIAN(A1:A100)",
        "=MEDIAN(1, 2, 3, 4, 100)"
    ],
    "MODE.SNGL": [
        "=MODE.SNGL(A1:A100)"
    ],
    "STDEV.P": [
        "=STDEV.P(A1:A100)",
        "=STDEV.S(B1:B100)"
    ],
    "IFERROR": [
        "=IFERROR(A1/B1, 0)",
        "=IFERROR(VLOOKUP(A1, B:C, 2, FALSE), \"\")"
    ],
    "TEXT": [
        "=TEXT(A1, \"0.00\")",
        "=TEXT(TODAY(), \"dddd, mmmm dd, yyyy\")",
        "=TEXT(NOW(), \"hh:mm AM/PM\")",
        "=TEXT(0.15, \"0%\")"
    ],
    "CONCATENATE": [
        "=CONCATENATE(\"Hello\", \" \", \"World\")",
        "=CONCATENATE(A1, \" - \", B1)"
    ],
    "TEXTJOIN": [
        "=TEXTJOIN(\", \", TRUE, A1:A10)",
        "=TEXTJOIN(\" \", TRUE, \"First\", \"Middle\", \"Last\")"
    ],
    "TODAY": [
        "=TODAY()",
        "=YEAR(TODAY())",
        "=TEXT(TODAY(), \"dd/mm/yyyy\")"
    ],
    "NOW": [
        "=NOW()",
        "=TEXT(NOW(), \"hh:mm AM/PM\")",
        "=HOUR(NOW())"
    ],
    "PMT": [
        "=PMT(0.05/12, 60, 10000)",
        "=PMT(6%/12, 360, 200000)"
    ],
    "FV": [
        "=FV(0.05/12, 60, -100, -1000)",
        "=FV(0.1, 5, -500)"
    ],
    "CONVERT": [
        "=CONVERT(100, \"F\", \"C\")",
        "=CONVERT(1, \"mi\", \"km\")"
    ],
    "WEBSERVICE": [
        "=WEBSERVICE(\"https://api.exchangerate-api.com/v4/latest/USD\")",
        "=FILTERXML(WEBSERVICE(\"http://api.example.com/xml\"), \"//price\")"
    ],
    "ISBLANK": [
        "=ISBLANK(A1)",
        "=IF(ISBLANK(A1), \"Missing\", \"Present\")"
    ],
    "LEFT": [
        "=LEFT(\"Hello World\", 5)",
        "=LEFT(A1, FIND(\" \", A1)-1)"
    ],
    "RIGHT": [
        "=RIGHT(\"Hello World\", 5)",
        "=RIGHT(A1, LEN(A1) - FIND(\" \", A1))"
    ],
    "MID": [
        "=MID(\"Hello World\", 7, 5)"
    ],
    "DATE": [
        "=DATE(2023, 12, 31)",
        "=DATE(YEAR(TODAY()), MONTH(TODAY())+1, 1)"
    ],
    "NETWORKDAYS": [
        "=NETWORKDAYS(A1, B1)",
        "=NETWORKDAYS(DATE(2023,1,1), DATE(2023,12,31))"
    ],
    "LAMBDA": [
        "=LAMBDA(x, x + 1)(10)",
        "=LAMBDA(a, b, a * b)(5, 10)",
        "=LAMBDA(x, y, LET(sum, x + y, sq, sum * sum, sq))(3, 4)",
        "=LAMBDA(str, LEN(str))( \"Hello\" )"
    ],
    "MAP": [
        "=MAP(A1:A10, LAMBDA(x, x * 2))",
        "=MAP(A1:A10, B1:B10, LAMBDA(a, b, a & \" - \" & b))",
        "=MAP(range, LAMBDA(val, IF(val > 50, \"High\", \"Low\")))"
    ],
    "REDUCE": [
        "=REDUCE(0, A1:A10, LAMBDA(acc, val, acc + val))",
        "=REDUCE(\"\", A1:A10, LAMBDA(acc, val, acc & \", \" & val))",
        "=REDUCE(1, A1:A5, LAMBDA(acc, val, acc * val))"
    ],
    "SCAN": [
        "=SCAN(0, A1:A10, LAMBDA(acc, val, acc + val))",
        "=SCAN(100, B1:B10, LAMBDA(acc, val, acc - val))"
    ],
    "MAKEARRAY": [
        "=MAKEARRAY(5, 5, LAMBDA(r, c, r * c))",
        "=MAKEARRAY(3, 3, LAMBDA(r, c, \"Row \" & r & \", Col \" & c))"
    ],
    "BYROW": [
        "=BYROW(A1:C10, LAMBDA(row, SUM(row)))",
        "=BYROW(A1:E10, LAMBDA(row, MAX(row) - MIN(row)))"
    ],
    "BYCOL": [
        "=BYCOL(A1:C10, LAMBDA(col, AVERAGE(col)))",
        "=BYCOL(A1:E10, LAMBDA(col, COUNTIF(col, \">0\")))"
    ],
    "SWITCH": [
        "=SWITCH(A1, 1, \"Sunday\", 2, \"Monday\", 3, \"Tuesday\", \"Other\")",
        "=SWITCH(TRUE, A1 > 90, \"A\", A1 > 80, \"B\", \"F\")",
        "=SWITCH(MONTH(TODAY()), 1, \"Jan\", 2, \"Feb\", \"Later\")"
    ],
    "OFFSET": [
        "=OFFSET(A1, 1, 1)",
        "=SUM(OFFSET(A1, 0, 0, 5, 1))",
        "=AVERAGE(OFFSET(start_cell, 0, 0, COUNT(A:A), 1))",
        "=OFFSET(A1, 2, 3, 1, 1)"
    ],
    "MATCH": [
        "=MATCH(100, A1:A10, 0)",
        "=MATCH(\"Apple\", A1:E1, 0)",
        "=MATCH(TRUE, A1:A10 > 50, 0)",
        "=INDEX(B1:B10, MATCH(MAX(A1:A10), A1:A10, 0))"
    ],
    "XLOOKUP": [
        "=XLOOKUP(A1, A2:A10, B2:B10)",
        "=XLOOKUP(A1, A2:E2, A3:E3)",
        "=XLOOKUP(A1, IDs, Names, \"Not Found\", 0, 1)",
        "=XLOOKUP(MAX(A:A), A:A, B:B)"
    ],
    "FILTER": [
        "=FILTER(A1:C10, B1:B10 > 100)",
        "=FILTER(A1:E10, (A1:A10=\"East\") * (C1:C10>500), \"No matches\")",
        "=FILTER(A1:Z1, A1:Z1 <> \"\")"
    ],
    "SORT": [
        "=SORT(A1:C10, 2, 1)",
        "=SORT(UNIQUE(A1:A100))",
        "=SORT(A1:B10, {1,2}, {1,-1})"
    ],
    "SORTBY": [
        "=SORTBY(A1:B10, B1:B10, -1)",
        "=SORTBY(A1:A10, B1:B10, 1, C1:C10, -1)"
    ],
    "TAKE": [
        "=TAKE(A1:C10, 3)",
        "=TAKE(A1:C10, -2)",
        "=TAKE(A1:C10, 3, 2)",
        "=TAKE(SORT(A1:B10, 2, -1), 5)"
    ],
    "DROP": [
        "=DROP(A1:C10, 1)",
        "=DROP(A1:C10, -1)",
        "=DROP(A1:C10, 1, 1)"
    ],
    "CHOOSECOLS": [
        "=CHOOSECOLS(A1:E10, 1, 3, 5)",
        "=CHOOSECOLS(A1:E10, -1)"
    ],
    "CHOOSEROWS": [
        "=CHOOSEROWS(A1:A10, 1, 3, 5)",
        "=CHOOSEROWS(A1:A10, -1, -2)"
    ],
    "TOCOL": [
        "=TOCOL(A1:C3)",
        "=TOCOL(A1:C3, 1)",
        "=TOCOL(A1:C3, 3)"
    ],
    "TOROW": [
        "=TOROW(A1:C3)",
        "=TOROW(A1:C3, 1)",
        "=TOROW(A1:C3, 3)"
    ]
};
