const fs = require('fs')
const path = require('path')

module.exports = async (req, res) => {
  try {
    const file = path.join(process.cwd(), 'Challange', 'Challange', 'device_stream_20min.jsonl')
    const txt = fs.readFileSync(file, 'utf8').trim()
    const arr = txt.split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l))
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'max-age=0, s-maxage=60')
    res.status(200).json(arr)
  } catch (err) {
    res.status(500).json({ error: String(err) })
  }
}
