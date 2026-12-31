# Global E-Commerce Sales & Customer Analytics (2025)
# Generates raw_ecommerce_sales.csv, runs a full data-cleaning pipeline,
# saves cleaned_ecommerce_sales.csv, and writes data.js for the browser dashboard.

$ErrorActionPreference = "Stop"

$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$dataDir = Join-Path $rootDir "data"
if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
}

$rawPath     = Join-Path $dataDir "raw_ecommerce_sales.csv"
$cleanedPath = Join-Path $dataDir "cleaned_ecommerce_sales.csv"
$dataJsPath  = Join-Path $rootDir "data.js"

# Seeded PRNG for reproducible dataset
$rng = New-Object System.Random(20250421)

function Get-Normal([double]$mean, [double]$std) {
    $u1 = 1.0 - $rng.NextDouble()
    $u2 = 1.0 - $rng.NextDouble()
    $z = [Math]::Sqrt(-2.0 * [Math]::Log($u1)) * [Math]::Cos(2.0 * [Math]::PI * $u2)
    return $mean + $std * $z
}

function Clamp([double]$val, [double]$min, [double]$max) {
    if ($val -lt $min) { return $min }
    if ($val -gt $max) { return $max }
    return $val
}

function Pick-Weighted($items) {
    $total = 0
    foreach ($it in $items) { $total += $it.w }
    $r = $rng.NextDouble() * $total
    $acc = 0
    foreach ($it in $items) {
        $acc += $it.w
        if ($r -le $acc) { return $it }
    }
    return $items[$items.Count - 1]
}

$markets = @(
    @{ country="United States";  code="US"; city="New York";     w=22; inc=78000 },
    @{ country="United Kingdom"; code="UK"; city="London";       w=13; inc=68000 },
    @{ country="Germany";        code="DE"; city="Berlin";       w=10; inc=65000 },
    @{ country="Canada";         code="CA"; city="Toronto";      w=9;  inc=71000 },
    @{ country="Australia";      code="AU"; city="Sydney";       w=7;  inc=74000 },
    @{ country="France";         code="FR"; city="Paris";        w=6;  inc=60000 },
    @{ country="India";          code="IN"; city="Mumbai";       w=6;  inc=31000 },
    @{ country="Pakistan";       code="PK"; city="Lahore";       w=5;  inc=26000 },
    @{ country="UAE";            code="AE"; city="Dubai";        w=5;  inc=88000 },
    @{ country="Japan";          code="JP"; city="Tokyo";        w=4;  inc=62000 },
    @{ country="Brazil";         code="BR"; city="Sao Paulo";    w=4;  inc=36000 },
    @{ country="Netherlands";    code="NL"; city="Amsterdam";    w=3;  inc=69000 },
    @{ country="Singapore";      code="SG"; city="Singapore";    w=3;  inc=92000 },
    @{ country="Spain";          code="ES"; city="Madrid";       w=2;  inc=49000 },
    @{ country="Italy";          code="IT"; city="Milan";        w=2;  inc=51000 }
)

$categories = @(
    @{ name="Electronics";     w=25; base=285; margin=24; disc=11 },
    @{ name="Fashion";         w=23; base=115; margin=39; disc=18 },
    @{ name="Home & Living";   w=18; base=175; margin=33; disc=12 },
    @{ name="Beauty & Health"; w=14; base=78;  margin=44; disc=14 },
    @{ name="Sports";          w=12; base=138; margin=30; disc=13 },
    @{ name="Books";           w=8;  base=46;  margin=42; disc=8  }
)

$payments = @(
    @{ name="Credit Card";      w=38 },
    @{ name="Digital Wallet";   w=29 },
    @{ name="Debit Card";       w=16 },
    @{ name="Cash on Delivery"; w=10 },
    @{ name="Bank Transfer";    w=7  }
)

$tiers = @(
    @{ name="VIP";    w=16; incBoost=24000; repeatProb=0.92; loyBase=4200 },
    @{ name="Gold";   w=25; incBoost=11000; repeatProb=0.78; loyBase=2500 },
    @{ name="Silver"; w=33; incBoost=0;     repeatProb=0.52; loyBase=1100 },
    @{ name="New";    w=26; incBoost=-8000; repeatProb=0.14; loyBase=260  }
)

$genders = @(
    @{ name="Female";     w=51 },
    @{ name="Male";       w=46 },
    @{ name="Non-Binary"; w=3  }
)

$shipTiers = @(
    @{ name="Express";  w=28; daysMean=2.1; daysStd=0.7; satBoost=0.45 },
    @{ name="Standard"; w=50; daysMean=4.8; daysStd=1.1; satBoost=0.05 },
    @{ name="Economy";  w=22; daysMean=8.4; daysStd=1.6; satBoost=-0.55 }
)

$monthWeights = @(
    @{ m=1;  label="Jan"; days=31; w=72 },
    @{ m=2;  label="Feb"; days=28; w=68 },
    @{ m=3;  label="Mar"; days=31; w=86 },
    @{ m=4;  label="Apr"; days=30; w=80 },
    @{ m=5;  label="May"; days=31; w=92 },
    @{ m=6;  label="Jun"; days=30; w=78 },
    @{ m=7;  label="Jul"; days=31; w=74 },
    @{ m=8;  label="Aug"; days=31; w=84 },
    @{ m=9;  label="Sep"; days=30; w=89 },
    @{ m=10; label="Oct"; days=31; w=96 },
    @{ m=11; label="Nov"; days=30; w=118 },
    @{ m=12; label="Dec"; days=31; w=125 }
)

$rawRecords = New-Object System.Collections.Generic.List[object]
$cleanTargetCount = 600

for ($i = 1; $i -le $cleanTargetCount; $i++) {
    $mk   = Pick-Weighted $markets
    $cat  = Pick-Weighted $categories
    $pay  = Pick-Weighted $payments
    $tier = Pick-Weighted $tiers
    $gen  = Pick-Weighted $genders
    $ship = Pick-Weighted $shipTiers
    $mo   = Pick-Weighted $monthWeights

    $day = $rng.Next(1, $mo.days + 1)
    $dateStr = "2025-{0:D2}-{1:D2}" -f $mo.m, $day

    # Age distribution with slight tier effect
    $ageBase = 34.5
    if ($tier.name -eq "VIP")  { $ageBase = 41.0 }
    if ($tier.name -eq "Gold") { $ageBase = 37.5 }
    if ($tier.name -eq "New")  { $ageBase = 29.5 }
    $age = [int][Math]::Round((Clamp (Get-Normal $ageBase 10.5) 18 74))

    # Annual income correlated with market, age, tier
    $ageIncFactor = ($age - 30) * 520
    $income = [int][Math]::Round((Clamp (Get-Normal ($mk.inc + $tier.incBoost + $ageIncFactor) 16500) 16000 155000))

    # Quantity slightly correlated with category & income
    $qtyMean = 2.1 + ($income / 110000.0)
    if ($cat.name -eq "Books")   { $qtyMean += 0.9 }
    if ($cat.name -eq "Fashion") { $qtyMean += 0.5 }
    $qty = [int][Math]::Round((Clamp (Get-Normal $qtyMean 1.2) 1 8))

    # Discount %
    $discMean = $cat.disc
    if ($mo.m -eq 11 -or $mo.m -eq 12) { $discMean += 6.0 }
    if ($tier.name -eq "VIP") { $discMean += 3.5 }
    $discountPct = [Math]::Round((Clamp (Get-Normal $discMean 6.5) 0 42), 1)

    # Order value driven by category base, quantity, income, discount
    $unitPrice = Clamp (Get-Normal ($cat.base * (0.72 + $income / 135000.0)) ($cat.base * 0.24)) 18 980
    $orderValue = [Math]::Round(($unitPrice * $qty * (1.0 - $discountPct / 100.0)), 2)

    # Items viewed correlated with order value & discount
    $viewed = [int][Math]::Round((Clamp (Get-Normal (4.5 + $qty * 2.1 + $discountPct * 0.16 + $orderValue / 220.0) 3.8) 2 38))

    # Shipping days driven by tier
    $shipDays = [int][Math]::Round((Clamp (Get-Normal $ship.daysMean $ship.daysStd) 1 13))

    # Profit margin inversely correlated with discount and shipping delays
    $margin = [Math]::Round((Clamp (Get-Normal ($cat.margin - $discountPct * 0.58 - $shipDays * 0.42 + ($income / 250000.0)) 5.2) 4 56), 1)
    $profit = [Math]::Round(($orderValue * $margin / 100.0), 2)

    # Satisfaction score negatively correlated with shipping days, positively with tier/margin
    $sat = [Math]::Round((Clamp (Get-Normal (4.05 + $ship.satBoost - $shipDays * 0.11 + $discountPct * 0.015) 0.58) 1.2 5.0), 1)

    # Repeat buyer & loyalty points
    $isRepeat = ($rng.NextDouble() -lt $tier.repeatProb)
    $repeatStr = if ($isRepeat) { "Yes" } else { "No" }
    $loyalty = [int][Math]::Round((Clamp (Get-Normal ($tier.loyBase + $orderValue * 1.45 + $income * 0.016) 420) 50 9800))

    # Return status (higher when satisfaction low or fashion)
    $retProb = 0.05
    if ($sat -lt 3.0) { $retProb += 0.22 }
    if ($cat.name -eq "Fashion") { $retProb += 0.08 }
    if ($discountPct -gt 28) { $retProb += 0.06 }
    $returnStatus = if ($rng.NextDouble() -lt $retProb) { "Returned" } else { "Kept" }

    $rec = [PSCustomObject]@{
        order_id           = ("ORD-{0:D5}" -f (10000 + $i))
        date               = $dateStr
        month              = $mo.label
        country            = $mk.country
        country_code       = $mk.code
        city               = $mk.city
        category           = $cat.name
        payment_method     = $pay.name
        customer_tier      = $tier.name
        gender             = $gen.name
        shipping_tier      = $ship.name
        repeat_buyer       = $repeatStr
        age                = "$age"
        annual_income      = "$income"
        quantity           = "$qty"
        items_viewed       = "$viewed"
        discount_pct       = "$discountPct"
        order_value        = "$orderValue"
        shipping_days      = "$shipDays"
        profit_margin      = "$margin"
        profit             = "$profit"
        satisfaction_score = "$sat"
        loyalty_points     = "$loyalty"
        return_status      = $returnStatus
    }
    $rawRecords.Add($rec)
}

# Inject realistic raw data quality issues to make the Cleaning Report 100% real
$missingAgeIdx     = @(12, 57, 108, 164, 219, 305, 412, 518)
$missingIncomeIdx  = @(28, 93, 187, 276, 389, 495)
$missingSatIdx     = @(41, 134, 248, 362, 471)
$missingPayIdx     = @(77, 204, 333)
$invalidAgeIdx     = @(15, 222, 444) # negative / unrealistic ages
$caseMessyIdx      = @(8, 63, 119, 175, 231, 287, 343, 399, 455, 511, 567)

foreach ($idx in $missingAgeIdx)    { $rawRecords[$idx].age = "" }
foreach ($idx in $missingIncomeIdx) { $rawRecords[$idx].annual_income = "" }
foreach ($idx in $missingSatIdx)    { $rawRecords[$idx].satisfaction_score = "" }
foreach ($idx in $missingPayIdx)    { $rawRecords[$idx].payment_method = "" }

$rawRecords[15].age  = "-4"
$rawRecords[222].age = "195"
$rawRecords[444].age = "0"

foreach ($idx in $caseMessyIdx) {
    $rawRecords[$idx].category = "  " + $rawRecords[$idx].category.ToLower() + " "
    $rawRecords[$idx].country  = $rawRecords[$idx].country.ToUpper()
}

# Add 24 duplicate rows
$dupSourceIdx = @(4, 19, 35, 52, 81, 102, 128, 155, 190, 214, 241, 268, 294, 321, 358, 382, 409, 437, 463, 491, 522, 548, 571, 588)
foreach ($idx in $dupSourceIdx) {
    $copy = $rawRecords[$idx].PSObject.Copy()
    $rawRecords.Add($copy)
}

# Export RAW CSV
$rawRecords | Export-Csv -Path $rawPath -NoTypeInformation -Encoding UTF8

# ---------------- CLEANING PIPELINE ----------------
$imported = Import-Csv -Path $rawPath -Encoding UTF8
$rawRowCount = $imported.Count

# 1. Trim whitespace & standardize casing
$trimmedFixed = 0
$countryCanon = @{}
foreach ($m in $markets) { $countryCanon[$m.country.ToLower()] = $m.country }
$catCanon = @{}
foreach ($c in $categories) { $catCanon[$c.name.ToLower()] = $c.name }

foreach ($r in $imported) {
    $origCat = $r.category
    $origCty = $r.country
    $cleanCat = $r.category.Trim().ToLower()
    $cleanCty = $r.country.Trim().ToLower()
    if ($catCanon.ContainsKey($cleanCat)) { $r.category = $catCanon[$cleanCat] }
    if ($countryCanon.ContainsKey($cleanCty)) { $r.country = $countryCanon[$cleanCty] }
    if ($r.category -ne $origCat -or $r.country -ne $origCty) { $trimmedFixed++ }
}

# 2. Remove exact duplicate order_ids
$seenIds = New-Object System.Collections.Generic.HashSet[string]
$deduped = New-Object System.Collections.Generic.List[object]
$duplicatesRemoved = 0
foreach ($r in $imported) {
    if ($seenIds.Add($r.order_id)) {
        $deduped.Add($r)
    } else {
        $duplicatesRemoved++
    }
}

# 3. Validate age range (18-80) and replace invalid ages with blank before imputation
$invalidAgesFlagged = 0
$validAges = New-Object System.Collections.Generic.List[double]
foreach ($r in $deduped) {
    if ($r.age -ne "") {
        $a = [double]$r.age
        if ($a -lt 18 -or $a -gt 80) {
            $r.age = ""
            $invalidAgesFlagged++
        } else {
            $validAges.Add($a)
        }
    }
}

# Compute medians for imputation
function Get-Median($list) {
    $sorted = $list | Sort-Object
    $n = $sorted.Count
    if ($n % 2 -eq 1) { return $sorted[[int]($n / 2)] }
    return ($sorted[$n/2 - 1] + $sorted[$n/2]) / 2.0
}

$validIncomes = $deduped | Where-Object { $_.annual_income -ne "" } | ForEach-Object { [double]$_.annual_income }
$validSats    = $deduped | Where-Object { $_.satisfaction_score -ne "" } | ForEach-Object { [double]$_.satisfaction_score }

$medianAge    = [int][Math]::Round((Get-Median $validAges))
$medianIncome = [int][Math]::Round((Get-Median $validIncomes))
$medianSat    = [Math]::Round((Get-Median $validSats), 1)

# Mode for payment_method
$modePay = ($deduped | Where-Object { $_.payment_method -ne "" } | Group-Object payment_method | Sort-Object Count -Descending | Select-Object -First 1).Name

$agesImputed = 0
$incomesImputed = 0
$satsImputed = 0
$payImputed = 0

$cleanedList = New-Object System.Collections.Generic.List[object]
foreach ($r in $deduped) {
    if ($r.age -eq "")                { $r.age = "$medianAge"; $agesImputed++ }
    if ($r.annual_income -eq "")      { $r.annual_income = "$medianIncome"; $incomesImputed++ }
    if ($r.satisfaction_score -eq "") { $r.satisfaction_score = "$medianSat"; $satsImputed++ }
    if ($r.payment_method -eq "")     { $r.payment_method = $modePay; $payImputed++ }

    $cleanedList.Add([PSCustomObject]@{
        order_id           = $r.order_id
        date               = $r.date
        month              = $r.month
        country            = $r.country
        country_code       = $r.country_code
        city               = $r.city
        category           = $r.category
        payment_method     = $r.payment_method
        customer_tier      = $r.customer_tier
        gender             = $r.gender
        shipping_tier      = $r.shipping_tier
        repeat_buyer       = $r.repeat_buyer
        age                = [int]$r.age
        annual_income      = [int]$r.annual_income
        quantity           = [int]$r.quantity
        items_viewed       = [int]$r.items_viewed
        discount_pct       = [double]$r.discount_pct
        order_value        = [double]$r.order_value
        shipping_days      = [int]$r.shipping_days
        profit_margin      = [double]$r.profit_margin
        profit             = [double]$r.profit
        satisfaction_score = [double]$r.satisfaction_score
        loyalty_points     = [int]$r.loyalty_points
        return_status      = $r.return_status
    })
}

# Export CLEANED CSV
$cleanedList | Export-Csv -Path $cleanedPath -NoTypeInformation -Encoding UTF8

# Build Cleaning Report Metadata
$missingImputedTotal = $agesImputed + $incomesImputed + $satsImputed + $payImputed
$report = [PSCustomObject]@{
    dataset_name          = "Global E-Commerce Sales & Customer Analytics (2025)"
    raw_file              = "data/raw_ecommerce_sales.csv"
    cleaned_file          = "data/cleaned_ecommerce_sales.csv"
    raw_rows              = $rawRowCount
    cleaned_rows          = $cleanedList.Count
    column_count          = 24
    duplicates_removed    = $duplicatesRemoved
    casing_trimmed_fixed  = $trimmedFixed
    invalid_ages_corrected = $invalidAgesFlagged
    missing_values_filled = $missingImputedTotal
    quality_score_before  = [Math]::Round((100 - (($duplicatesRemoved + $trimmedFixed + $invalidAgesFlagged + $missingImputedTotal) / ($rawRowCount * 1.0)) * 100), 1)
    quality_score_after   = 100.0
    steps = @(
        [PSCustomObject]@{ step="Whitespace & Casing Normalization"; column="category, country"; action="Trimmed whitespace and standardized Title Case"; affected=$trimmedFixed; status="Fixed" },
        [PSCustomObject]@{ step="Duplicate Removal"; column="order_id"; action="Dropped exact duplicate order IDs"; affected=$duplicatesRemoved; status="Removed" },
        [PSCustomObject]@{ step="Range / Outlier Validation"; column="age"; action="Flagged out-of-range ages (< 18 or > 80) for imputation"; affected=$invalidAgesFlagged; status="Fixed" },
        [PSCustomObject]@{ step="Median Imputation (Age)"; column="age"; action="Filled missing/invalid values with median ($medianAge yrs)"; affected=$agesImputed; status="Imputed" },
        [PSCustomObject]@{ step="Median Imputation (Income)"; column="annual_income"; action="Filled missing values with median (`$$medianIncome)"; affected=$incomesImputed; status="Imputed" },
        [PSCustomObject]@{ step="Median Imputation (Satisfaction)"; column="satisfaction_score"; action="Filled missing ratings with median ($medianSat / 5.0)"; affected=$satsImputed; status="Imputed" },
        [PSCustomObject]@{ step="Mode Imputation (Payment)"; column="payment_method"; action="Filled blank entries with mode ('$modePay')"; affected=$payImputed; status="Imputed" }
    )
    schema = @(
        [PSCustomObject]@{ name="order_id"; type="String"; missing_raw=0; missing_clean=0; role="Identifier" },
        [PSCustomObject]@{ name="date / month"; type="Date"; missing_raw=0; missing_clean=0; role="Temporal" },
        [PSCustomObject]@{ name="country / city"; type="Categorical"; missing_raw=0; missing_clean=0; role="Geography" },
        [PSCustomObject]@{ name="category"; type="Categorical"; missing_raw=0; missing_clean=0; role="Product" },
        [PSCustomObject]@{ name="payment_method"; type="Categorical"; missing_raw=$payImputed; missing_clean=0; role="Transaction" },
        [PSCustomObject]@{ name="customer_tier"; type="Ordinal"; missing_raw=0; missing_clean=0; role="Segment" },
        [PSCustomObject]@{ name="shipping_tier"; type="Ordinal"; missing_raw=0; missing_clean=0; role="Logistics" },
        [PSCustomObject]@{ name="age"; type="Integer"; missing_raw=($agesImputed - $invalidAgesFlagged); missing_clean=0; role="Demographic" },
        [PSCustomObject]@{ name="annual_income"; type="Integer"; missing_raw=$incomesImputed; missing_clean=0; role="Financial" },
        [PSCustomObject]@{ name="order_value"; type="Float"; missing_raw=0; missing_clean=0; role="Revenue KPI" },
        [PSCustomObject]@{ name="discount_pct"; type="Float"; missing_raw=0; missing_clean=0; role="Promotion" },
        [PSCustomObject]@{ name="profit_margin"; type="Float"; missing_raw=0; missing_clean=0; role="Profitability" },
        [PSCustomObject]@{ name="shipping_days"; type="Integer"; missing_raw=0; missing_clean=0; role="Logistics" },
        [PSCustomObject]@{ name="satisfaction_score"; type="Float"; missing_raw=$satsImputed; missing_clean=0; role="Experience" },
        [PSCustomObject]@{ name="loyalty_points"; type="Integer"; missing_raw=0; missing_clean=0; role="Retention" }
    )
}

# Write data.js so index.html works seamlessly via file:// without CORS errors
$dataJson   = $cleanedList | ConvertTo-Json -Depth 4 -Compress
$reportJson = $report | ConvertTo-Json -Depth 5 -Compress

$jsContent = @"
// Auto-generated by prepare_data.ps1 from data/cleaned_ecommerce_sales.csv
window.DASHBOARD_DATA = $dataJson;
window.CLEANING_REPORT = $reportJson;
"@

[System.IO.File]::WriteAllText($dataJsPath, $jsContent, [System.Text.UTF8Encoding]::new($false))

Write-Host "SUCCESS: Raw=$($rawRowCount) rows, Cleaned=$($cleanedList.Count) rows"
Write-Host "  Raw CSV:     $rawPath"
Write-Host "  Cleaned CSV: $cleanedPath"
Write-Host "  JS Bundle:   $dataJsPath"
