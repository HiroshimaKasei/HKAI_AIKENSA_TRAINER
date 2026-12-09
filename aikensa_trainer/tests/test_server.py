import http.client
import json
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path

from PIL import Image

from aikensa_trainer.server import Handler, TOKEN


class ServerTests(unittest.TestCase):
    def test_authenticated_export_and_rejected_request(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "source"
            source.mkdir()
            for name in ("a", "b"):
                Image.new("RGB", (100, 100)).save(source / f"{name}.png")
                (source / f"{name}.json").write_text(json.dumps({
                    "imageWidth": 100, "imageHeight": 100,
                    "shapes": [{"label": "item", "shape_type": "rectangle",
                                "points": [[10, 10], [20, 20]]}]
                }))
            server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
            thread = threading.Thread(target=server.serve_forever)
            thread.start()
            try:
                conn = http.client.HTTPConnection("127.0.0.1", server.server_port)
                conn.request("GET", "/")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"Training Studio", response.read())
                body = json.dumps({"source": str(source), "destination": str(root / "output"),
                                   "task": "detect", "classes": "item", "keypoints": "1",
                                   "tile_size": "", "overlap": "0.2"})
                headers = {"Content-Type": "application/json",
                           "Origin": f"http://127.0.0.1:{server.server_port}"}
                conn.request("POST", "/export", body, headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 403)
                response.read()
                conn.close()
                conn = http.client.HTTPConnection("127.0.0.1", server.server_port)
                headers["X-Trainer-Token"] = TOKEN
                conn.request("POST", "/export", body, headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read())["counts"]["val"], 1)
                self.assertTrue((root / "output" / "dataset.yaml").is_file())
                conn.close()
            finally:
                server.shutdown()
                thread.join()
                server.server_close()


if __name__ == "__main__":
    unittest.main()
