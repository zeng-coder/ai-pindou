# Test script to create collections
$json = '[{"TableName":"stores","CommandType":"INSERT","Command":"{\"insert\":\"stores\",\"documents\":[{\"_init\":true}]}"}]'
Write-Host "Command JSON: $json"
& tcb db nosql execute -e cloud1-d1gjep4vzdcd45ab9 --command $json --json
