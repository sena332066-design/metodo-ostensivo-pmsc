import unittest
from unittest.mock import patch
import command_worker as m
class Test(unittest.TestCase):
    def test_scope(self):
        self.assertEqual(len(m.CODES),31)
        self.assertNotIn("LI-02",m.CODES);self.assertNotIn("DC-02",m.CODES)
        self.assertTrue(all(m.source(c).startswith("https://") for c in m.CODES))
    def test_idle(self):
        with patch.object(m,"rpc",return_value={"estado":"idle"}) as rpc,patch.object(m,"capture") as cap:
            m.main();rpc.assert_called_once_with({"action":"claim"});cap.assert_not_called()
    def test_busy(self):
        with patch.object(m,"rpc",return_value={"estado":"busy"}),patch.object(m,"execute") as ex:
            m.main();ex.assert_not_called()
    def test_invalid_scope(self):
        with patch.object(m,"rpc") as rpc:
            with self.assertRaises(ValueError):m.execute({"id":"test","fontes":["LI-02"]})
            rpc.assert_not_called()
    def test_success(self):
        r={"estado":"SEM_ALTERACAO","hash":"x"}
        with patch.object(m,"capture",return_value=("ficticio","a"*64)),patch.object(m,"rpc",side_effect=[r,{**r,"reenvio":True}]) as rpc:
            self.assertTrue(m.process("test","LI-03"))
            self.assertEqual(rpc.call_args_list[0].args,rpc.call_args_list[1].args)
    def test_failure(self):
        r={"estado":"FALHA","hash":None}
        with patch.object(m,"capture",side_effect=ValueError("CAPTURAS_DIVERGENTES")),patch.object(m,"rpc",side_effect=[r,{**r,"reenvio":True}]) as rpc:
            self.assertFalse(m.process("test","LI-03"))
            self.assertEqual(rpc.call_args_list[0].args[0]["erro"],"CAPTURAS_DIVERGENTES")
            self.assertIsNone(rpc.call_args_list[0].args[0]["documento"])
    def test_network(self):
        with patch.object(m,"capture",return_value=("ficticio","a"*64)),patch.object(m,"rpc",side_effect=TimeoutError()):
            self.assertFalse(m.process("test","LI-03"))
    def test_all_sources_and_finish(self):
        with patch.object(m,"process",return_value=True) as process,patch.object(m,"rpc",return_value={"estado":"complete"}) as rpc:
            self.assertTrue(m.execute({"id":"test","fontes":sorted(m.CODES)}))
            self.assertEqual(process.call_count,31)
            rpc.assert_called_once_with({"action":"finish","id":"test"})
    def test_partial(self):
        with patch.object(m,"process",return_value=False),patch.object(m,"rpc",return_value={"estado":"partial"}):
            self.assertFalse(m.execute({"id":"test","fontes":sorted(m.CODES)}))
    def test_bad_replay(self):
        r={"estado":"SEM_ALTERACAO","hash":"x"}
        with patch.object(m,"capture",return_value=("ficticio","a"*64)),patch.object(m,"rpc",side_effect=[r,{**r,"reenvio":False}]):
            self.assertFalse(m.process("test","LI-03"))
if __name__=="__main__":unittest.main(verbosity=2)
