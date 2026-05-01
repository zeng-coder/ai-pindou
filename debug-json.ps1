# Test with different escaping
$json = '[{"TableName":"stores","CommandType":"INSERT","Command":"{\"insert\":\"stores\",\"documents\":[{\"_init\":true}]}"}]'
Write-Host "Testing JSON: $json"
Write-Host "Length: $($json.Length)"
